import { and, eq, ne, sql } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import {
  activities,
  activityChallenges,
  activityEducationalGoals,
  activityReviewFindings,
  activityReviewProposals,
  challenges,
  educationalGoalAgeGroups,
  educationalGoals,
} from '../../../drizzle/schema';
import { RISK_TEXT_MAX_LENGTH } from '@/lib/activities/write';
import { effectiveAgeGroup } from './rules';
import { isAgeGroup, isRiskLevel, isRiskTarget } from './types';

export type DecisionOutcome =
  | { ok: true }
  | { ok: false; code: 'not_found' | 'already_decided' | 'stale' | 'invalid'; message: string };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

interface FindingRow {
  id: string;
  proposal_id: string;
  dimension: string;
  kind: string;
  target: string;
  age_group: string | null;
  suggested_value: string | null;
  status: string;
}

/** Applies one accepted finding to the activity inside the transaction. Returns a Portuguese message on refusal. */
async function applyFinding(tx: Tx, activityId: string, finding: FindingRow): Promise<string | null> {
  if (finding.kind === 'note') return null;

  if (finding.dimension === 'objectives') {
    if (!finding.age_group || !isAgeGroup(finding.age_group)) return 'Divisão do objetivo inválida';
    const [goal] = await tx.select({ id: educationalGoals.id }).from(educationalGoals).where(eq(educationalGoals.code, finding.target)).limit(1);
    if (!goal) return `Objetivo ${finding.target} não encontrado`;

    if (finding.kind === 'remove') {
      const links = await tx.select().from(activityEducationalGoals).where(eq(activityEducationalGoals.activity_id, activityId));
      if (links.length <= 1) return 'A atividade ficaria sem objetivos';
      if (!links.some((link) => link.goal_id === goal.id && link.age_group === finding.age_group)) return null;
      await tx
        .delete(activityEducationalGoals)
        .where(
          and(
            eq(activityEducationalGoals.activity_id, activityId),
            eq(activityEducationalGoals.goal_id, goal.id),
            eq(activityEducationalGoals.age_group, finding.age_group)
          )
        );
      return null;
    }

    if (finding.kind === 'add') {
      const valid = await tx
        .select()
        .from(educationalGoalAgeGroups)
        .where(and(eq(educationalGoalAgeGroups.goal_id, goal.id), eq(educationalGoalAgeGroups.age_group, effectiveAgeGroup(finding.age_group))));
      if (valid.length === 0) return `O objetivo ${finding.target} não existe para esta divisão`;
      await tx
        .insert(activityEducationalGoals)
        .values({ activity_id: activityId, goal_id: goal.id, age_group: finding.age_group })
        .onConflictDoNothing();
      return null;
    }
    return 'Tipo de alteração não suportado';
  }

  if (finding.dimension === 'challenges') {
    const [challenge] = await tx.select({ id: challenges.id }).from(challenges).where(eq(challenges.code, finding.target)).limit(1);
    if (!challenge) return `Desafio ${finding.target} não encontrado`;
    if (finding.kind === 'remove') {
      await tx.delete(activityChallenges).where(and(eq(activityChallenges.activity_id, activityId), eq(activityChallenges.challenge_id, challenge.id)));
      return null;
    }
    if (finding.kind === 'add') {
      await tx.insert(activityChallenges).values({ activity_id: activityId, challenge_id: challenge.id }).onConflictDoNothing();
      return null;
    }
    return 'Tipo de alteração não suportado';
  }

  if (finding.dimension === 'risks') {
    if (finding.kind !== 'change' || !isRiskTarget(finding.target)) return 'Campo de risco inválido';
    const value = (finding.suggested_value ?? '').trim();
    if (!value) return 'Valor sugerido vazio';
    if (finding.target.endsWith('_level')) {
      if (!isRiskLevel(value)) return 'Nível de risco inválido';
    } else if (value.length > RISK_TEXT_MAX_LENGTH) {
      return `O texto excede ${RISK_TEXT_MAX_LENGTH} caracteres`;
    }
    await tx.update(activities).set({ [finding.target]: value }).where(eq(activities.id, activityId));
    return null;
  }

  return 'Dimensão não suportada';
}

/**
 * Records an admin's decision on one finding. Accepting applies the change to the activity in the same
 * transaction; a proposal for an activity that was edited after the review cannot be accepted.
 */
export async function decideFinding(
  findingId: string,
  userId: string,
  decision: 'accepted' | 'rejected',
  reason: string | null
): Promise<DecisionOutcome> {
  return db.transaction(async (tx): Promise<DecisionOutcome> => {
    const [row] = await tx
      .select({
        finding: activityReviewFindings,
        proposal: activityReviewProposals,
        activity_updated_at: activities.updated_at,
      })
      .from(activityReviewFindings)
      .innerJoin(activityReviewProposals, eq(activityReviewProposals.id, activityReviewFindings.proposal_id))
      .innerJoin(activities, eq(activities.id, activityReviewProposals.activity_id))
      .where(eq(activityReviewFindings.id, findingId))
      .for('update', { of: activityReviewFindings })
      .limit(1);

    if (!row) return { ok: false, code: 'not_found', message: 'Proposta não encontrada' };
    if (row.finding.status !== 'pending') return { ok: false, code: 'already_decided', message: 'Esta proposta já foi decidida' };

    if (decision === 'accepted') {
      if (row.activity_updated_at.getTime() !== row.proposal.activity_updated_at.getTime()) {
        return { ok: false, code: 'stale', message: 'A atividade foi alterada depois da revisão. Reveja a atividade de novo.' };
      }
      const refusal = await applyFinding(tx, row.proposal.activity_id, row.finding);
      if (refusal) {
        await tx.update(activityReviewFindings).set({ apply_note: refusal }).where(eq(activityReviewFindings.id, findingId));
        return { ok: false, code: 'invalid', message: refusal };
      }
      const [updated] = await tx
        .update(activities)
        .set({ updated_at: new Date() })
        .where(eq(activities.id, row.proposal.activity_id))
        .returning({ updated_at: activities.updated_at });
      if (updated) {
        await tx
          .update(activityReviewProposals)
          .set({ activity_updated_at: updated.updated_at })
          .where(eq(activityReviewProposals.id, row.proposal.id));
      }
    }

    await tx
      .update(activityReviewFindings)
      .set({ status: decision, decided_by: userId, decided_at: new Date(), decision_reason: reason?.trim() || null, apply_note: null })
      .where(eq(activityReviewFindings.id, findingId));

    const [pending] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(activityReviewFindings)
      .where(and(eq(activityReviewFindings.proposal_id, row.proposal.id), eq(activityReviewFindings.status, 'pending'), ne(activityReviewFindings.kind, 'note')));
    if ((pending?.count ?? 0) === 0) {
      await tx.update(activityReviewProposals).set({ status: 'decided' }).where(eq(activityReviewProposals.id, row.proposal.id));
    }
    return { ok: true };
  });
}
