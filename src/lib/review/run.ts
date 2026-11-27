import { and, eq, gt, sql } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { logger } from '@/lib/errors/error-logger';
import {
  activityReviewFindings,
  activityReviewProposals,
  activityReviewRuns,
} from '../../../drizzle/schema';
import { buildLessons } from './lessons';
import {
  loadMitigationCounts,
  loadRecentDecisions,
  loadReferenceData,
  loadReviewContexts,
  selectNextActivityIds,
} from './load';
import { RUBRIC_VERSION } from './knowledge/rubric';
import { reviewActivity, type ReviewModel } from './reviewer';
import { runRuleChecks } from './rules';
import type { DraftFinding, ReviewContext } from './types';

export const DEFAULT_BATCH_SIZE = 50;
export const MAX_BATCH_SIZE = 100;
const CONCURRENCY = 3;
/** A run still marked running after this long is treated as dead, so a new batch can start. */
const STALE_RUN_MINUTES = 45;

export class ReviewRunBusyError extends Error {
  constructor() {
    super('Já existe um lote de revisão a decorrer');
    this.name = 'ReviewRunBusyError';
  }
}

export interface StartedRun {
  runId: string;
  activityIds: string[];
}

/** Creates a run for the next unreviewed activities. Throws when a run is already in progress. */
export async function createReviewRun(userId: string, modelName: string, requested = DEFAULT_BATCH_SIZE): Promise<StartedRun | null> {
  const size = Math.max(1, Math.min(requested, MAX_BATCH_SIZE));
  const [running] = await db
    .select({ id: activityReviewRuns.id })
    .from(activityReviewRuns)
    .where(
      and(
        eq(activityReviewRuns.status, 'running'),
        gt(activityReviewRuns.created_at, sql`now() - (${STALE_RUN_MINUTES} * interval '1 minute')`)
      )
    )
    .limit(1);
  if (running) throw new ReviewRunBusyError();

  const activityIds = await selectNextActivityIds(size);
  if (activityIds.length === 0) return null;

  const [run] = await db
    .insert(activityReviewRuns)
    .values({
      started_by: userId,
      model: modelName,
      rubric_version: RUBRIC_VERSION,
      requested: activityIds.length,
    })
    .returning({ id: activityReviewRuns.id });
  if (!run) throw new Error('Não foi possível criar o lote de revisão');
  return { runId: run.id, activityIds };
}

interface Shared {
  reference: Awaited<ReturnType<typeof loadReferenceData>>;
  mitigationCounts: Map<string, number>;
  lessons: string;
}

export async function storeProposal(
  runId: string,
  context: ReviewContext,
  summary: string | null,
  findings: DraftFinding[],
  status: 'pending' | 'no_change' | 'failed',
  error: string | null
): Promise<void> {
  await db.transaction(async (tx) => {
    const [proposal] = await tx
      .insert(activityReviewProposals)
      .values({
        run_id: runId,
        activity_id: context.id,
        activity_updated_at: context.updated_at,
        status,
        summary,
        error,
      })
      .returning({ id: activityReviewProposals.id });
    if (!proposal || findings.length === 0) return;
    await tx.insert(activityReviewFindings).values(
      findings.map((finding) => ({
        proposal_id: proposal.id,
        dimension: finding.dimension,
        kind: finding.kind,
        source: finding.source,
        target: finding.target,
        age_group: finding.age_group,
        current_value: finding.current_value,
        suggested_value: finding.suggested_value,
        rationale: finding.rationale,
        confidence: finding.confidence,
        severity: finding.severity,
      }))
    );
  });
}

/** Reviews the given activities and stores the proposals. Never throws: failures are stored on the run. */
export async function processReviewRun(runId: string, activityIds: string[], model: ReviewModel): Promise<void> {
  let completed = 0;
  let failed = 0;
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    const [reference, mitigationCounts, decisions, contexts] = await Promise.all([
      loadReferenceData(),
      loadMitigationCounts(),
      loadRecentDecisions(),
      loadReviewContexts(activityIds),
    ]);
    const shared: Shared = { reference, mitigationCounts, lessons: buildLessons(decisions) };
    const queue = [...contexts];

    const worker = async () => {
      for (let context = queue.shift(); context; context = queue.shift()) {
        const ruleFindings = runRuleChecks(context, shared.reference, shared.mitigationCounts);
        try {
          const result = await reviewActivity(model, context, shared.reference, ruleFindings, shared.lessons);
          inputTokens += result.inputTokens;
          outputTokens += result.outputTokens;
          const all = [...ruleFindings.filter((finding) => finding.kind !== 'note' || finding.dimension === 'risks'), ...result.findings];
          await storeProposal(runId, context, result.summary, all, all.length === 0 ? 'no_change' : 'pending', null);
          completed += 1;
        } catch (error) {
          failed += 1;
          const message = error instanceof Error ? error.message : String(error);
          logger.error('Activity review failed', error instanceof Error ? error : undefined, { runId, activityId: context.id, message });
          await storeProposal(runId, context, null, ruleFindings, 'failed', message.slice(0, 500));
        }
        await db
          .update(activityReviewRuns)
          .set({ completed, failed, input_tokens: inputTokens, output_tokens: outputTokens })
          .where(eq(activityReviewRuns.id, runId));
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));

    await db
      .update(activityReviewRuns)
      .set({ status: 'done', completed, failed, input_tokens: inputTokens, output_tokens: outputTokens, finished_at: new Date() })
      .where(eq(activityReviewRuns.id, runId));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Activity review run failed', error instanceof Error ? error : undefined, { runId, message });
    await db
      .update(activityReviewRuns)
      .set({ status: 'failed', error: message.slice(0, 500), completed, failed, finished_at: new Date() })
      .where(eq(activityReviewRuns.id, runId));
  }
}
