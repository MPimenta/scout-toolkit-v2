import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { setupTestDatabase, teardownTestDatabase, resetTestDatabase } from '../../setup';
import { db } from '@/lib/db/server';
import {
  activities,
  activityAgeGroups,
  activityChallenges,
  activityEducationalGoals,
  activityReviewFindings,
  activityReviewProposals,
  activityReviewRuns,
  challengeGoals,
  challengeTypes,
  challenges,
  educationalAreas,
  educationalGoals,
  user,
} from '../../../drizzle/schema';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { refreshChallengeFindings } from '@/lib/review/refresh';
import { decideFinding } from '@/lib/review/apply';
import { loadChallengeCoverage } from '@/lib/challenges/load-coverage';

describe('partial challenge coverage (DB)', () => {
  let activityId: string;
  let challengeId: string;
  let runId: string;
  let adminId: string;

  beforeAll(async () => {
    requireLocalTestDatabase();
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  async function proposalFor(activity: string, status: 'pending' | 'decided' | 'no_change' | 'failed') {
    const [row] = await db.select({ updated_at: activities.updated_at }).from(activities).where(eq(activities.id, activity));
    const [proposal] = await db
      .insert(activityReviewProposals)
      .values({ run_id: runId, activity_id: activity, activity_updated_at: row!.updated_at, status })
      .returning({ id: activityReviewProposals.id });
    return proposal!.id;
  }

  beforeEach(async () => {
    await resetTestDatabase();
    const [admin] = await db.insert(user).values({ email: 'revisor@example.com', name: 'Revisor', role: 'admin' }).returning({ id: user.id });
    adminId = admin!.id;
    const [run] = await db
      .insert(activityReviewRuns)
      .values({ started_by: admin!.id, model: 'teste', rubric_version: '1.0', requested: 1, completed: 1, status: 'done' })
      .returning({ id: activityReviewRuns.id });
    runId = run!.id;

    const [area] = await db.insert(educationalAreas).values({ name: 'Área', icon: 'users', code: 'AR' }).returning({ id: educationalAreas.id });
    const goals = await db
      .insert(educationalGoals)
      .values([
        { area_id: area!.id, title: 'Objetivo A', code: '4E.1.1' },
        { area_id: area!.id, title: 'Objetivo B', code: '4E.2.1' },
        { area_id: area!.id, title: 'Objetivo C', code: '4E.3.1' },
      ])
      .returning({ id: educationalGoals.id });
    const [type] = await db.insert(challengeTypes).values({ code: 'CC', name: 'Tipo' }).returning({ id: challengeTypes.id });
    const [challenge] = await db
      .insert(challenges)
      .values({ code: 'CC-P', type_id: type!.id, age_group: 'scouts', title: 'Desafio parcial', integration_age_groups: [] })
      .returning({ id: challenges.id });
    challengeId = challenge!.id;
    // The challenge needs A and B; the activity will have only A.
    await db.insert(challengeGoals).values([
      { challenge_id: challengeId, goal_id: goals[0]!.id },
      { challenge_id: challengeId, goal_id: goals[1]!.id },
    ]);

    const [activity] = await db
      .insert(activities)
      .values({
        name: 'Jogo parcial',
        description: 'Descrição',
        materials: 'Nada',
        instructions: 'Preparação. Desenvolvimento. Fecho e debriefing.',
        approximate_duration_minutes: 20,
        effort_level: 'medium',
      })
      .returning({ id: activities.id });
    activityId = activity!.id;
    await db.insert(activityAgeGroups).values({ activity_id: activityId, age_group: 'scouts' });
    await db.insert(activityEducationalGoals).values({ activity_id: activityId, goal_id: goals[0]!.id, age_group: 'scouts' });
  });

  it('reports a linked challenge as partial, with the missing objective and its title', async () => {
    await db.insert(activityChallenges).values({ activity_id: activityId, challenge_id: challengeId });
    const coverage = await loadChallengeCoverage([{ id: challengeId, age_group: 'scouts' }], [{ code: '4E.1.1', age_group: 'scouts' }]);
    expect(coverage.get(challengeId)).toEqual({
      required: 2,
      covered: 1,
      band: 'partial',
      missing: [{ code: '4E.2.1', title: 'Objetivo B' }],
    });
  });

  it('reports the same challenge as complete once the activity has both objectives', async () => {
    const coverage = await loadChallengeCoverage(
      [{ id: challengeId, age_group: 'scouts' }],
      [
        { code: '4E.1.1', age_group: 'scouts' },
        { code: '4E.2.1', age_group: 'scouts' },
      ]
    );
    expect(coverage.get(challengeId)).toMatchObject({ required: 2, covered: 2, band: 'complete', missing: [] });
  });

  it('links the challenge when a reviewer accepts the partial suggestion', async () => {
    const proposalId = await proposalFor(activityId, 'pending');
    await refreshChallengeFindings();
    const [finding] = await db.select().from(activityReviewFindings).where(eq(activityReviewFindings.proposal_id, proposalId));
    expect(finding).toMatchObject({ target: 'CC-P', kind: 'add' });

    expect(await decideFinding(finding!.id, adminId, 'accepted', null)).toEqual({ ok: true });
    const links = await db.select().from(activityChallenges).where(eq(activityChallenges.activity_id, activityId));
    expect(links).toHaveLength(1);
    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.id, proposalId));
    expect(proposal?.status).toBe('decided');
  });

  it('adds the partial suggestion to a decided proposal and opens it again, leaving what was decided alone', async () => {
    const proposalId = await proposalFor(activityId, 'decided');
    const [earlier] = await db
      .insert(activityReviewFindings)
      .values({
        proposal_id: proposalId,
        dimension: 'risks',
        kind: 'change',
        source: 'model',
        target: 'physical_mitigation',
        rationale: 'Genérica.',
        confidence: 'high',
        severity: 'medium',
        status: 'accepted',
      })
      .returning({ id: activityReviewFindings.id });

    const result = await refreshChallengeFindings();
    expect(result).toMatchObject({ checked: 1, added: 1, reopened: 1, stale: 0 });

    const findings = await db.select().from(activityReviewFindings).where(eq(activityReviewFindings.proposal_id, proposalId));
    const added = findings.find((finding) => finding.target === 'CC-P')!;
    expect(added).toMatchObject({ kind: 'add', source: 'rule', confidence: 'medium', status: 'pending', dimension: 'challenges' });
    expect(findings.find((finding) => finding.id === earlier!.id)).toMatchObject({ status: 'accepted' });
    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.id, proposalId));
    expect(proposal?.status).toBe('pending');
  });

  it('is safe to repeat and does not raise a rejected suggestion again', async () => {
    const proposalId = await proposalFor(activityId, 'no_change');
    await refreshChallengeFindings();
    await db
      .update(activityReviewFindings)
      .set({ status: 'rejected' })
      .where(eq(activityReviewFindings.proposal_id, proposalId));
    await db.update(activityReviewProposals).set({ status: 'decided' }).where(eq(activityReviewProposals.id, proposalId));

    const again = await refreshChallengeFindings();
    expect(again).toMatchObject({ added: 0, reopened: 0 });
    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.id, proposalId));
    expect(proposal?.status).toBe('decided');
  });

  it('keeps a failed proposal failed, and skips one whose activity was edited after the review', async () => {
    const failed = await proposalFor(activityId, 'failed');
    expect(await refreshChallengeFindings()).toMatchObject({ added: 1, reopened: 0 });
    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.id, failed));
    expect(proposal?.status).toBe('failed');

    await db.delete(activityReviewFindings).where(eq(activityReviewFindings.proposal_id, failed));
    await db.update(activities).set({ updated_at: new Date(Date.now() + 60_000) }).where(eq(activities.id, activityId));
    expect(await refreshChallengeFindings()).toMatchObject({ added: 0, stale: 1 });
  });

  it('adds nothing to a proposal whose activity has a linked partial challenge (it is valid)', async () => {
    await db.insert(activityChallenges).values({ activity_id: activityId, challenge_id: challengeId });
    await proposalFor(activityId, 'decided');
    expect(await refreshChallengeFindings()).toMatchObject({ added: 0, reopened: 0 });
  });
});
