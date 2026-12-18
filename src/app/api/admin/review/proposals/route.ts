import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { activities, activityReviewFindings, activityReviewProposals } from '../../../../../../drizzle/schema';
import { withApiErrorHandler } from '@/lib/errors';
import { requireReviewerApi } from '@/lib/review/access';

const PAGE_SIZE = 20;

/** Proposals with their findings. `status=open` (default) lists proposals that still have pending findings. */
export const GET = withApiErrorHandler(async (request: NextRequest) => {
  const gate = await requireReviewerApi();
  if ('error' in gate) return gate.error;

  const url = request.nextUrl;
  const status = url.searchParams.get('status');
  const view = status === 'decided' ? 'decided' : status === 'all' ? 'all' : 'open';
  const offset = Math.max(0, Number.parseInt(url.searchParams.get('offset') ?? '0', 10) || 0);

  const hasPending = sql`exists (select 1 from activity_review_findings f where f.proposal_id = ${activityReviewProposals.id} and f.status = 'pending' and f.kind <> 'note')`;
  const hasFindings = sql`exists (select 1 from activity_review_findings f where f.proposal_id = ${activityReviewProposals.id})`;
  const where = view === 'open' ? hasPending : view === 'decided' ? and(hasFindings, sql`not ${hasPending}`) : hasFindings;

  const rows = await db
    .select({
      proposal: activityReviewProposals,
      activity_name: activities.name,
      activity_updated_at: activities.updated_at,
    })
    .from(activityReviewProposals)
    .innerJoin(activities, eq(activities.id, activityReviewProposals.activity_id))
    .where(where)
    .orderBy(desc(activityReviewProposals.created_at), asc(activities.name))
    .limit(PAGE_SIZE + 1)
    .offset(offset);

  const page = rows.slice(0, PAGE_SIZE);
  const findingRows = page.length
    ? await db
        .select()
        .from(activityReviewFindings)
        .where(inArray(activityReviewFindings.proposal_id, page.map((row) => row.proposal.id)))
        .orderBy(asc(activityReviewFindings.dimension), desc(activityReviewFindings.severity))
    : [];

  const proposals = page.map((row) => ({
    id: row.proposal.id,
    run_id: row.proposal.run_id,
    activity_id: row.proposal.activity_id,
    activity_name: row.activity_name,
    summary: row.proposal.summary,
    status: row.proposal.status,
    stale: row.activity_updated_at.getTime() !== row.proposal.activity_updated_at.getTime(),
    created_at: row.proposal.created_at,
    findings: findingRows.filter((finding) => finding.proposal_id === row.proposal.id),
  }));

  return NextResponse.json({ data: proposals, pagination: { has_more: rows.length > PAGE_SIZE, next_offset: offset + PAGE_SIZE } });
});
