import Anthropic from '@anthropic-ai/sdk';
import { buildSystemBlocks, buildUserMessage, type SystemBlock } from './prompt';
import {
  modelOutputSchema,
  SUBMIT_REVIEW_TOOL,
  isAgeGroup,
  isRiskLevel,
  isRiskTarget,
  type DraftFinding,
  type ModelOutput,
  type ReferenceData,
  type ReviewContext,
} from './types';

export const DEFAULT_REVIEW_MODEL = 'claude-opus-5-5';

export interface ModelCallResult {
  /** The raw input of the submit_review tool call, or null when the model did not call it. */
  output: unknown;
  inputTokens: number;
  outputTokens: number;
}

/** The only thing the reviewer needs from a model, so tests can replace it. */
export interface ReviewModel {
  readonly name: string;
  call(system: SystemBlock[], userMessage: string): Promise<ModelCallResult>;
}

export function createAnthropicReviewModel(apiKey: string, model = DEFAULT_REVIEW_MODEL): ReviewModel {
  const client = new Anthropic({ apiKey });
  return {
    name: model,
    async call(system, userMessage) {
      const response = await client.messages.create({
        model,
        max_tokens: 4000,
        system,
        tools: [SUBMIT_REVIEW_TOOL],
        tool_choice: { type: 'tool', name: SUBMIT_REVIEW_TOOL.name },
        messages: [{ role: 'user', content: userMessage }],
      });
      const toolUse = response.content.find((block) => block.type === 'tool_use');
      return {
        output: toolUse && toolUse.type === 'tool_use' ? toolUse.input : null,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      };
    },
  };
}

export function reviewModelFromEnv(): ReviewModel {
  const apiKey = process.env['ANTHROPIC_API_KEY'];
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY não está definida');
  return createAnthropicReviewModel(apiKey, process.env['REVIEW_MODEL'] || DEFAULT_REVIEW_MODEL);
}

export interface ReviewResult {
  summary: string;
  findings: DraftFinding[];
  inputTokens: number;
  outputTokens: number;
}

/** Turns validated model output into findings, dropping the ones that cannot be applied or checked. */
export function modelFindingsToDrafts(
  output: ModelOutput,
  context: ReviewContext,
  reference: ReferenceData
): DraftFinding[] {
  const goalByCode = new Map(reference.goals.map((goal) => [goal.code, goal]));
  const linked = new Set(context.goals.map((goal) => `${goal.code}|${goal.age_group}`));
  const drafts: DraftFinding[] = [];

  for (const finding of output.findings) {
    const base = {
      source: 'model' as const,
      rationale: finding.rationale.trim(),
      confidence: finding.confidence,
      severity: finding.severity,
    };

    if (finding.dimension === 'objectives') {
      const goal = goalByCode.get(finding.target);
      const ageGroup = finding.age_group ?? null;
      if (!goal || !ageGroup || !isAgeGroup(ageGroup)) continue;
      if (finding.kind === 'remove' && linked.has(`${finding.target}|${ageGroup}`)) {
        drafts.push({ ...base, dimension: 'objectives', kind: 'remove', target: goal.code, age_group: ageGroup, current_value: `${goal.code} ${goal.title}`, suggested_value: null });
      } else if (finding.kind === 'add' && !linked.has(`${finding.target}|${ageGroup}`)) {
        const valid = goal.age_groups.includes(ageGroup === 'leaders' ? 'rovers' : ageGroup);
        if (valid) drafts.push({ ...base, dimension: 'objectives', kind: 'add', target: goal.code, age_group: ageGroup, current_value: null, suggested_value: `${goal.code} ${goal.title}` });
      }
      continue;
    }

    if (finding.dimension === 'risks') {
      if (!isRiskTarget(finding.target)) continue;
      const suggested = (finding.suggested_value ?? '').trim();
      if (!suggested) continue;
      if (finding.target.endsWith('_level') && !isRiskLevel(suggested)) continue;
      const current = context[finding.target];
      if (current === suggested) continue;
      drafts.push({ ...base, dimension: 'risks', kind: 'change', target: finding.target, age_group: null, current_value: current ?? null, suggested_value: suggested });
    }
  }
  return drafts;
}

/**
 * Reviews one activity with the model: one call, one retry when the answer does not fit the schema.
 * Rule findings are produced elsewhere and passed in so the model can see them.
 */
export async function reviewActivity(
  model: ReviewModel,
  context: ReviewContext,
  reference: ReferenceData,
  ruleFindings: DraftFinding[],
  lessons: string
): Promise<ReviewResult> {
  const system = buildSystemBlocks(lessons);
  const message = buildUserMessage(context, reference, ruleFindings);
  let inputTokens = 0;
  let outputTokens = 0;
  let lastError = 'A resposta do modelo não seguiu o formato esperado';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await model.call(system, message);
    inputTokens += result.inputTokens;
    outputTokens += result.outputTokens;
    const parsed = modelOutputSchema.safeParse(result.output);
    if (parsed.success) {
      return {
        summary: parsed.data.summary.trim(),
        findings: modelFindingsToDrafts(parsed.data, context, reference),
        inputTokens,
        outputTokens,
      };
    }
    lastError = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
  }
  throw new Error(lastError);
}
