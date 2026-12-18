import { asc, eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { activityReviewFindings, activityReviewProposals } from '../../../drizzle/schema';
import { loadReferenceData, loadReviewContexts } from './load';
import { checkChallengeConsistency } from './rules';
import type { DraftFinding } from './types';

const CHUNK = 100;

export interface RefreshResult {
  /** Proposals looked at. */
  checked: number;
  /** Challenge findings added to proposals. */
  added: number;
  /** Decided or "no change" proposals that gained a pending finding and are open again. */
  reopened: number;
  /** Proposals left alone because the activity was edited after the review (a new finding could not be accepted). */
  stale: number;
}

const keyOf = (finding: { dimension: string; kind: string; target: string; age_group: string | null; source: string }) =>
  [finding.dimension, finding.kind, finding.target, finding.age_group ?? '', finding.source].join('|');

/**
 * Re-runs the challenge checks on activities that already have a proposal and adds the findings the proposal lacks.
 * Append-only: no finding or decision is changed or removed, and a finding that matches one already on the proposal
 * (whatever its status, so a rejected suggestion is not raised again) is not added twice. No model is called.
 */
export async function refreshChallengeFindings(): Promise<RefreshResult> {
  const result: RefreshResult = { checked: 0, added: 0, reopened: 0, stale: 0 };
  const reference = await loadReferenceData();

  const proposals = await db
    .select({
      id: activityReviewProposals.id,
      activity_id: activityReviewProposals.activity_id,
      activity_updated_at: activityReviewProposals.activity_updated_at,
      status: activityReviewProposals.status,
    })
    .from(activityReviewProposals)
    .orderBy(asc(activityReviewProposals.created_at), asc(activityReviewProposals.id));

  for (let offset = 0; offset < proposals.length; offset += CHUNK) {
    const chunk = proposals.slice(offset, offset + CHUNK);
    const contexts = new Map((await loadReviewContexts(chunk.map((proposal) => proposal.activity_id))).map((context) => [context.id, context]));
    const existing = await db
      .select({
        proposal_id: activityReviewFindings.proposal_id,
        dimension: activityReviewFindings.dimension,
        kind: activityReviewFindings.kind,
        target: activityReviewFindings.target,
        age_group: activityReviewFindings.age_group,
        source: activityReviewFindings.source,
      })
      .from(activityReviewFindings)
      .where(inArray(activityReviewFindings.proposal_id, chunk.map((proposal) => proposal.id)));
    const seen = new Map<string, Set<string>>();
    for (const row of existing) {
      const set = seen.get(row.proposal_id) ?? new Set<string>();
      set.add(keyOf(row));
      seen.set(row.proposal_id, set);
    }

    for (const proposal of chunk) {
      result.checked += 1;
      const context = contexts.get(proposal.activity_id);
      if (!context) continue;
      if (context.updated_at.getTime() !== proposal.activity_updated_at.getTime()) {
        result.stale += 1;
        continue;
      }
      const known = seen.get(proposal.id) ?? new Set<string>();
      const fresh: DraftFinding[] = checkChallengeConsistency(context, reference).filter((finding) => !known.has(keyOf(finding)));
      if (fresh.length === 0) continue;

      await db.transaction(async (tx) => {
        await tx.insert(activityReviewFindings).values(
          fresh.map((finding) => ({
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
        if (proposal.status === 'decided' || proposal.status === 'no_change') {
          await tx.update(activityReviewProposals).set({ status: 'pending' }).where(eq(activityReviewProposals.id, proposal.id));
          result.reopened += 1;
        }
      });
      result.added += fresh.length;
    }
  }
  return result;
}
