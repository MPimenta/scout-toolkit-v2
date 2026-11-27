import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq, inArray } from 'drizzle-orm';
import { setupTestDatabase, teardownTestDatabase, resetTestDatabase } from '../../setup';
import { db } from '@/lib/db/server';
import {
  activities,
  activityAgeGroups,
  activityEducationalGoals,
  activityReviewFindings,
  activityReviewProposals,
  activityReviewRuns,
  educationalGoals,
  user,
} from '../../../drizzle/schema';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { applyProgressMatrix } from '@/lib/reference-data/progress-matrix';
import { createReviewRun, processReviewRun, ReviewRunBusyError } from '@/lib/review/run';
import { decideFinding } from '@/lib/review/apply';
import { countUnreviewedActivities, loadRecentDecisions } from '@/lib/review/load';
import type { ReviewModel } from '@/lib/review/reviewer';

const fakeModel: ReviewModel = {
  name: 'fake-model',
  async call() {
    return {
      output: {
        summary: 'A mitigação é genérica.',
        findings: [
          {
            dimension: 'risks',
            kind: 'change',
            target: 'physical_mitigation',
            suggested_value: 'Dois dirigentes acompanham o jogo e o terreno é verificado antes.',
            rationale: 'A mitigação não diz quem faz o quê (ORI-2).',
            confidence: 'high',
            severity: 'medium',
          },
        ],
      },
      inputTokens: 1200,
      outputTokens: 150,
    };
  },
};

async function goalId(code: string): Promise<string> {
  const [row] = await db.select({ id: educationalGoals.id }).from(educationalGoals).where(eq(educationalGoals.code, code));
  return row!.id;
}

async function insertActivity(name: string): Promise<string> {
  const [row] = await db
    .insert(activities)
    .values({
      name,
      description: 'Descrição',
      materials: 'Nada',
      instructions: 'Preparação. Desenvolvimento. Fecho e debriefing.',
      approximate_duration_minutes: 20,
      effort_level: 'medium',
      physical_risk_level: 'medium',
      physical_risk: 'Queda ao correr',
      physical_mitigation: 'Ter cuidado',
    })
    .returning({ id: activities.id });
  await db.insert(activityAgeGroups).values({ activity_id: row!.id, age_group: 'scouts' });
  return row!.id;
}

describe('activity review (DB)', () => {
  let adminId: string;
  let activityId: string;

  beforeAll(async () => {
    requireLocalTestDatabase();
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
    await applyProgressMatrix(db);
    const [admin] = await db.insert(user).values({ email: 'revisor@example.com', name: 'Revisor', role: 'admin' }).returning({ id: user.id });
    adminId = admin!.id;
    activityId = await insertActivity('Jogo de teste');
    // 1A.2 belongs to the Tribo de Escoteiros; 1A.1 does not, so the rule check flags it.
    await db.insert(activityEducationalGoals).values([
      { activity_id: activityId, goal_id: await goalId('1A.2'), age_group: 'scouts' },
      { activity_id: activityId, goal_id: await goalId('1A.1'), age_group: 'scouts' },
    ]);
  });

  async function runBatch() {
    const started = await createReviewRun(adminId, fakeModel.name, 50);
    expect(started).not.toBeNull();
    await processReviewRun(started!.runId, started!.activityIds, fakeModel);
    return started!;
  }

  it('reviews the next unreviewed activities and stores rule and model findings', async () => {
    expect(await countUnreviewedActivities()).toBe(1);
    const started = await runBatch();

    const [run] = await db.select().from(activityReviewRuns).where(eq(activityReviewRuns.id, started.runId));
    expect(run).toMatchObject({ status: 'done', completed: 1, failed: 0, input_tokens: 1200, output_tokens: 150 });

    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.run_id, started.runId));
    expect(proposal).toMatchObject({ activity_id: activityId, status: 'pending' });

    const findings = await db.select().from(activityReviewFindings).where(eq(activityReviewFindings.proposal_id, proposal!.id));
    const keys = findings.map((finding) => `${finding.source} ${finding.kind} ${finding.target}`);
    expect(keys).toContain('rule remove 1A.1');
    expect(keys).toContain('model change physical_mitigation');

    // The next batch starts with activities that have no proposal yet.
    expect(await countUnreviewedActivities()).toBe(0);
    expect(await createReviewRun(adminId, fakeModel.name, 50)).toBeNull();
  });

  it('does not start a second batch while one is running', async () => {
    await createReviewRun(adminId, fakeModel.name, 50);
    await insertActivity('Outro jogo');
    await expect(createReviewRun(adminId, fakeModel.name, 50)).rejects.toBeInstanceOf(ReviewRunBusyError);
  });

  it('applies an accepted finding, records the decision and closes the proposal when all are decided', async () => {
    const started = await runBatch();
    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.run_id, started.runId));
    const findings = await db.select().from(activityReviewFindings).where(eq(activityReviewFindings.proposal_id, proposal!.id));
    const objective = findings.find((finding) => finding.target === '1A.1')!;
    const risk = findings.find((finding) => finding.target === 'physical_mitigation' && finding.source === 'model')!;

    expect(await decideFinding(objective.id, adminId, 'accepted', null)).toEqual({ ok: true });
    const links = await db.select().from(activityEducationalGoals).where(eq(activityEducationalGoals.activity_id, activityId));
    expect(links).toHaveLength(1);

    expect(await decideFinding(risk.id, adminId, 'accepted', null)).toEqual({ ok: true });
    const [activity] = await db.select().from(activities).where(eq(activities.id, activityId));
    expect(activity!.physical_mitigation).toContain('Dois dirigentes');

    // Notes and unresolved findings keep the proposal open; everything actionable is decided here.
    const remaining = await db.select().from(activityReviewFindings).where(inArray(activityReviewFindings.proposal_id, [proposal!.id]));
    const stillPending = remaining.filter((finding) => finding.status === 'pending' && finding.kind !== 'note');
    const [after] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.id, proposal!.id));
    expect(after!.status).toBe(stillPending.length === 0 ? 'decided' : 'pending');

    const decided = remaining.find((finding) => finding.id === objective.id);
    expect(decided).toMatchObject({ status: 'accepted' });
    expect(await decideFinding(objective.id, adminId, 'accepted', null)).toMatchObject({ ok: false, code: 'already_decided' });
  });

  it('keeps a rejected finding out of the activity and remembers the reason for the next batch', async () => {
    const started = await runBatch();
    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.run_id, started.runId));
    const [finding] = await db
      .select()
      .from(activityReviewFindings)
      .where(eq(activityReviewFindings.proposal_id, proposal!.id))
      .then((rows) => rows.filter((row) => row.target === 'physical_mitigation' && row.source === 'model'));

    expect(await decideFinding(finding!.id, adminId, 'rejected', 'o dirigente já supervisiona')).toEqual({ ok: true });
    const [activity] = await db.select().from(activities).where(eq(activities.id, activityId));
    expect(activity!.physical_mitigation).toBe('Ter cuidado');

    const decisions = await loadRecentDecisions();
    expect(decisions[0]).toMatchObject({ status: 'rejected', decision_reason: 'o dirigente já supervisiona' });
  });

  it('refuses to accept a finding after the activity was edited', async () => {
    const started = await runBatch();
    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.run_id, started.runId));
    const findings = await db.select().from(activityReviewFindings).where(eq(activityReviewFindings.proposal_id, proposal!.id));
    const objective = findings.find((finding) => finding.target === '1A.1')!;

    await db.update(activities).set({ updated_at: new Date(Date.now() + 60_000) }).where(eq(activities.id, activityId));
    expect(await decideFinding(objective.id, adminId, 'accepted', null)).toMatchObject({ ok: false, code: 'stale' });
    const links = await db.select().from(activityEducationalGoals).where(eq(activityEducationalGoals.activity_id, activityId));
    expect(links).toHaveLength(2);
  });

  it('never leaves an activity without objectives', async () => {
    const started = await runBatch();
    const [proposal] = await db.select().from(activityReviewProposals).where(eq(activityReviewProposals.run_id, started.runId));
    await db.delete(activityEducationalGoals).where(eq(activityEducationalGoals.goal_id, await goalId('1A.2')));
    const [bad] = await db
      .insert(activityReviewFindings)
      .values({
        proposal_id: proposal!.id,
        dimension: 'objectives',
        kind: 'remove',
        source: 'model',
        target: '1A.1',
        age_group: 'scouts',
        rationale: 'sem suporte',
      })
      .returning({ id: activityReviewFindings.id });
    expect(await decideFinding(bad!.id, adminId, 'accepted', null)).toMatchObject({ ok: false, code: 'invalid' });
  });
});
