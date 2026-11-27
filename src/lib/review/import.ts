import { inArray } from 'drizzle-orm';
import { z } from 'zod';
import { AGE_GROUP_VALUES } from '../../../drizzle/schema/category-values';
import {
  REVIEW_DIMENSION_VALUES,
  REVIEW_KIND_VALUES,
  REVIEW_LEVEL_VALUES,
  REVIEW_SOURCE_VALUES,
} from '../../../drizzle/schema/activity-review';
import { db } from '@/lib/db/server';
import { activities, activityReviewProposals, activityReviewRuns } from '../../../drizzle/schema';
import { reviewFingerprint } from './fingerprint';
import { loadReviewContexts } from './load';
import { storeProposal } from './run';
import { isRiskTarget, type DraftFinding, type ReviewContext } from './types';

/** A review done outside the app (for example by an assistant working through a batch), ready to be queued. */
export const reviewImportSchema = z.object({
  version: z.literal(1),
  model: z.string().min(1).max(120),
  rubric_version: z.string().min(1).max(20),
  proposals: z
    .array(
      z.object({
        external_id: z.string().min(1).max(60),
        name: z.string().min(1).max(300),
        fingerprint: z.string().length(64),
        summary: z.string().max(600).nullish(),
        findings: z
          .array(
            z.object({
              dimension: z.enum(REVIEW_DIMENSION_VALUES),
              kind: z.enum(REVIEW_KIND_VALUES),
              source: z.enum(REVIEW_SOURCE_VALUES),
              target: z.string().min(1).max(60),
              age_group: z.enum(AGE_GROUP_VALUES).nullish(),
              current_value: z.string().max(2000).nullish(),
              suggested_value: z.string().max(2000).nullish(),
              rationale: z.string().min(1).max(1500),
              confidence: z.enum(REVIEW_LEVEL_VALUES),
              severity: z.enum(REVIEW_LEVEL_VALUES),
            })
          )
          .max(40),
      })
    )
    .min(1)
    .max(200),
});

export type ReviewImport = z.infer<typeof reviewImportSchema>;

export interface ImportResult {
  run_id: string | null;
  imported: number;
  skipped: { external_id: string; reason: 'unknown' | 'changed' | 'already_reviewed' }[];
}

/** What the activity holds today for the thing a finding talks about, so the screen can show it next to the suggestion. */
function currentValueFor(context: ReviewContext, finding: ReviewImport['proposals'][number]['findings'][number]): string | null {
  if (finding.current_value) return finding.current_value;
  if (finding.dimension === 'risks' && isRiskTarget(finding.target)) return context[finding.target];
  if (finding.dimension === 'objectives' && finding.kind !== 'add') {
    const goal = context.goals.find((item) => item.code === finding.target && (!finding.age_group || item.age_group === finding.age_group));
    return goal ? `${goal.code} ${goal.title}` : null;
  }
  if (finding.dimension === 'challenges' && finding.kind !== 'add') {
    const challenge = context.challenges.find((item) => item.code === finding.target && (!finding.age_group || item.age_group === finding.age_group));
    return challenge ? `${challenge.code} ${challenge.title}` : null;
  }
  return null;
}

/**
 * Queues the proposals of an external review. An activity is skipped when it is unknown, when it already
 * has a proposal, or when its name or risk text differs from what was reviewed (the review would be stale).
 */
export async function importReview(userId: string, data: ReviewImport): Promise<ImportResult> {
  const externalIds = data.proposals.map((proposal) => proposal.external_id);
  const rows = await db
    .select({ id: activities.id, external_id: activities.external_id })
    .from(activities)
    .where(inArray(activities.external_id, externalIds));
  const idByExternal = new Map(rows.flatMap((row) => (row.external_id ? [[row.external_id, row.id] as const] : [])));
  const contexts = new Map((await loadReviewContexts([...idByExternal.values()])).map((context) => [context.id, context]));
  const already = new Set(
    (await db.select({ id: activityReviewProposals.activity_id }).from(activityReviewProposals).where(inArray(activityReviewProposals.activity_id, [...idByExternal.values()]))).map(
      (row) => row.id
    )
  );

  const skipped: ImportResult['skipped'] = [];
  const accepted: { context: ReviewContext; proposal: ReviewImport['proposals'][number] }[] = [];
  for (const proposal of data.proposals) {
    const id = idByExternal.get(proposal.external_id);
    const context = id ? contexts.get(id) : undefined;
    if (!id || !context) {
      skipped.push({ external_id: proposal.external_id, reason: 'unknown' });
    } else if (already.has(id)) {
      skipped.push({ external_id: proposal.external_id, reason: 'already_reviewed' });
    } else if (context.name !== proposal.name || reviewFingerprint(context) !== proposal.fingerprint) {
      skipped.push({ external_id: proposal.external_id, reason: 'changed' });
    } else {
      accepted.push({ context, proposal });
    }
  }
  if (accepted.length === 0) return { run_id: null, imported: 0, skipped };

  const [run] = await db
    .insert(activityReviewRuns)
    .values({
      started_by: userId,
      model: data.model,
      rubric_version: data.rubric_version,
      requested: data.proposals.length,
      completed: accepted.length,
      status: 'done',
      finished_at: new Date(),
    })
    .returning({ id: activityReviewRuns.id });
  if (!run) throw new Error('Não foi possível criar o lote de revisão');

  for (const { context, proposal } of accepted) {
    const findings: DraftFinding[] = proposal.findings.map((finding) => ({
      dimension: finding.dimension,
      kind: finding.kind,
      source: finding.source,
      target: finding.target,
      age_group: finding.age_group ?? null,
      current_value: currentValueFor(context, finding),
      suggested_value: finding.suggested_value ?? null,
      rationale: finding.rationale,
      confidence: finding.confidence,
      severity: finding.severity,
    }));
    await storeProposal(run.id, context, proposal.summary ?? null, findings, findings.length === 0 ? 'no_change' : 'pending', null);
  }
  return { run_id: run.id, imported: accepted.length, skipped };
}
