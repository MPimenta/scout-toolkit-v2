import { NextResponse } from 'next/server';
import { desc, ne, sql } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { activityReviewFindings, activityReviewProposals, activityReviewRuns } from '../../../../../../drizzle/schema';
import { withApiErrorHandler } from '@/lib/errors';
import { requireReviewerApi } from '@/lib/review/access';
import { countUnreviewedActivities } from '@/lib/review/load';
import { DEFAULT_BATCH_SIZE } from '@/lib/review/run';
import { DEFAULT_REVIEW_MODEL } from '@/lib/review/reviewer';

export const GET = withApiErrorHandler(async () => {
  const gate = await requireReviewerApi();
  if ('error' in gate) return gate.error;

  const [unreviewed, findingRows, proposalRows, [lastRun]] = await Promise.all([
    countUnreviewedActivities(),
    db
      .select({ dimension: activityReviewFindings.dimension, status: activityReviewFindings.status, count: sql<number>`count(*)::int` })
      .from(activityReviewFindings)
      .where(ne(activityReviewFindings.kind, 'note'))
      .groupBy(activityReviewFindings.dimension, activityReviewFindings.status),
    db
      .select({ status: activityReviewProposals.status, count: sql<number>`count(*)::int` })
      .from(activityReviewProposals)
      .groupBy(activityReviewProposals.status),
    db.select().from(activityReviewRuns).orderBy(desc(activityReviewRuns.created_at)).limit(1),
  ]);

  const findings = { pending: 0, accepted: 0, rejected: 0 };
  const byDimension: Record<string, { accepted: number; rejected: number; pending: number }> = {};
  for (const row of findingRows) {
    findings[row.status] += row.count;
    const entry = (byDimension[row.dimension] ??= { accepted: 0, rejected: 0, pending: 0 });
    entry[row.status] += row.count;
  }
  const proposals: Record<string, number> = {};
  for (const row of proposalRows) proposals[row.status] = row.count;

  return NextResponse.json({ data: {
    unreviewed,
    batch_size: DEFAULT_BATCH_SIZE,
    findings,
    by_dimension: byDimension,
    proposals,
    last_run: lastRun ?? null,
    model: process.env['REVIEW_MODEL'] || DEFAULT_REVIEW_MODEL,
    model_configured: Boolean(process.env['ANTHROPIC_API_KEY']),
  } });
});
