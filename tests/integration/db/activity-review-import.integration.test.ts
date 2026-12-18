import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { setupTestDatabase, teardownTestDatabase, resetTestDatabase } from '../../setup';
import { db } from '@/lib/db/server';
import {
  activities,
  activityAgeGroups,
  activityReviewFindings,
  activityReviewProposals,
  user,
} from '../../../drizzle/schema';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { reviewFingerprint } from '@/lib/review/fingerprint';
import { importReview, reviewImportSchema } from '@/lib/review/import';

const BASE = {
  name: 'Jogo importado',
  physical_risk_level: 'high',
  physical_risk: 'Queda ao correr',
  physical_mitigation: 'Ter cuidado',
  psychological_risk_level: null,
  psychological_risk: null,
  psychological_mitigation: null,
};

function payload(overrides: { fingerprint?: string; external_id?: string } = {}) {
  return reviewImportSchema.parse({
    version: 1,
    model: 'revisão manual',
    rubric_version: '1.0',
    proposals: [
      {
        external_id: overrides.external_id ?? 'ATV-9001',
        name: BASE.name,
        fingerprint: overrides.fingerprint ?? reviewFingerprint(BASE),
        summary: 'Mitigação genérica.',
        findings: [
          {
            dimension: 'risks',
            kind: 'change',
            source: 'model',
            target: 'physical_mitigation',
            suggested_value: 'Dois dirigentes acompanham e o terreno é verificado.',
            rationale: 'Não diz quem faz o quê (ORI-2).',
            confidence: 'high',
            severity: 'medium',
          },
        ],
      },
    ],
  });
}

describe('activity review import (DB)', () => {
  let adminId: string;

  beforeAll(async () => {
    requireLocalTestDatabase();
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
    const [admin] = await db.insert(user).values({ email: 'revisor@example.com', name: 'Revisor', role: 'admin' }).returning({ id: user.id });
    adminId = admin!.id;
    const [row] = await db
      .insert(activities)
      .values({
        external_id: 'ATV-9001',
        name: BASE.name,
        description: 'Descrição',
        materials: 'Nada',
        instructions: 'Preparação. Desenvolvimento. Fecho e debriefing.',
        approximate_duration_minutes: 20,
        effort_level: 'medium',
        physical_risk_level: 'high',
        physical_risk: BASE.physical_risk,
        physical_mitigation: BASE.physical_mitigation,
      })
      .returning({ id: activities.id });
    await db.insert(activityAgeGroups).values({ activity_id: row!.id, age_group: 'scouts' });
  });

  it('queues the proposal with the current value next to the suggestion', async () => {
    const result = await importReview(adminId, payload());
    expect(result).toMatchObject({ imported: 1, skipped: [] });

    const [proposal] = await db.select().from(activityReviewProposals);
    expect(proposal).toMatchObject({ status: 'pending', summary: 'Mitigação genérica.' });
    const [finding] = await db.select().from(activityReviewFindings).where(eq(activityReviewFindings.proposal_id, proposal!.id));
    expect(finding).toMatchObject({ current_value: 'Ter cuidado', status: 'pending', source: 'model' });
  });

  it('skips an activity that changed since the review, an unknown one, and a repeat import', async () => {
    const changed = await importReview(adminId, payload({ fingerprint: 'a'.repeat(64) }));
    expect(changed).toMatchObject({ imported: 0, skipped: [{ external_id: 'ATV-9001', reason: 'changed' }] });

    const unknown = await importReview(adminId, payload({ external_id: 'ATV-0000' }));
    expect(unknown.skipped).toEqual([{ external_id: 'ATV-0000', reason: 'unknown' }]);

    expect((await importReview(adminId, payload())).imported).toBe(1);
    const again = await importReview(adminId, payload());
    expect(again).toMatchObject({ imported: 0, skipped: [{ external_id: 'ATV-9001', reason: 'already_reviewed' }] });
  });
});
