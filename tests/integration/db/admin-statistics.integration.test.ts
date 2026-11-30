import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { setupTestDatabase, teardownTestDatabase, resetTestDatabase } from '../../setup';
import { db } from '@/lib/db/server';
import {
  activities,
  activityAgeGroups,
  activityChallenges,
  activityEducationalGoals,
  challengeGoals,
  challengeTypes,
  challenges,
  educationalAreas,
  educationalGoalAgeGroups,
  educationalGoals,
  generalObjectives,
  programEntries,
  programs,
  user,
} from '../../../drizzle/schema';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { loadCoverage, buildCoverageWorkbook, coverageExportRows } from '@/lib/admin/coverage';
import { loadRanking, rankingQuerySchema } from '@/lib/admin/ranking';
import { GET as coverageRoute } from '@/app/api/admin/coverage/route';
import { GET as exportRoute } from '@/app/api/admin/coverage/export/route';
import { GET as rankingRoute } from '@/app/api/admin/ranking/route';
import * as XLSX from 'xlsx';

const mockAuth = vi.fn();
vi.mock('@/lib/auth/config', () => ({ auth: () => mockAuth() }));

const ADMIN = { user: { id: '550e8400-e29b-41d4-a716-446655440040', role: 'admin', email: 'cov-admin@example.com', name: 'Admin' } };
const MEMBER = { user: { id: '550e8400-e29b-41d4-a716-446655440041', role: 'user', email: 'cov-member@example.com', name: 'Membro' } };

describe('admin coverage and ranking (DB)', () => {
  let activityIds: Record<string, string> = {};
  let goalIds: Record<string, string> = {};
  let challengeIds: Record<string, string> = {};

  beforeAll(async () => {
    requireLocalTestDatabase();
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  async function activity(name: string, groups: string[], approved = true) {
    const [row] = await db
      .insert(activities)
      .values({ name, description: 'd', materials: 'm', instructions: 'i', approximate_duration_minutes: 20, effort_level: 'low', is_approved: approved })
      .returning({ id: activities.id });
    await db.insert(activityAgeGroups).values(groups.map((age_group) => ({ activity_id: row!.id, age_group: age_group as 'scouts' })));
    activityIds[name] = row!.id;
    return row!.id;
  }

  beforeEach(async () => {
    await resetTestDatabase();
    activityIds = {};
    mockAuth.mockResolvedValue(ADMIN);
    await db.insert(user).values([
      { id: ADMIN.user.id, email: ADMIN.user.email, name: 'Admin', role: 'admin' },
      { id: MEMBER.user.id, email: MEMBER.user.email, name: 'Membro', role: 'user' },
    ]);

    const [area] = await db.insert(educationalAreas).values({ name: 'Espiritual', icon: 'x', code: '4E' }).returning({ id: educationalAreas.id });
    const [general] = await db.insert(generalObjectives).values({ area_id: area!.id, code: '4E', title: 'Geral' }).returning({ id: generalObjectives.id });
    const goalRows = await db
      .insert(educationalGoals)
      .values([
        { area_id: area!.id, general_objective_id: general!.id, title: 'Meta 1', code: '4E.1.1' },
        { area_id: area!.id, general_objective_id: general!.id, title: 'Meta partilhada', code: '4E.3-4' },
        { area_id: area!.id, general_objective_id: general!.id, title: 'Meta sem atividades', code: '4E.9' },
      ])
      .returning({ id: educationalGoals.id, code: educationalGoals.code });
    goalIds = Object.fromEntries(goalRows.map((goal) => [goal.code, goal.id]));
    await db.insert(educationalGoalAgeGroups).values([
      { goal_id: goalIds['4E.1.1']!, age_group: 'cub_scouts' },
      { goal_id: goalIds['4E.3-4']!, age_group: 'adventurers' },
      { goal_id: goalIds['4E.3-4']!, age_group: 'rovers' },
      { goal_id: goalIds['4E.9']!, age_group: 'scouts' },
    ]);

    // 4E.1.1 for Lobitos: three approved activities and one unapproved.
    for (const name of ['L1', 'L2', 'L3']) await activity(name, ['cub_scouts']);
    await activity('L-pendente', ['cub_scouts'], false);
    // 4E.3-4: two activities for Exploradores, one for Caminheiros (one of them also reaches Dirigentes, which have no objectives).
    await activity('E1', ['adventurers']);
    await activity('E2', ['adventurers']);
    await activity('C1', ['rovers', 'leaders']);

    const links = [
      ['L1', '4E.1.1', 'cub_scouts'], ['L2', '4E.1.1', 'cub_scouts'], ['L3', '4E.1.1', 'cub_scouts'], ['L-pendente', '4E.1.1', 'cub_scouts'],
      ['E1', '4E.3-4', 'adventurers'], ['E2', '4E.3-4', 'adventurers'],
      ['C1', '4E.3-4', 'rovers'], ['C1', '4E.3-4', 'leaders'],
    ] as const;
    await db.insert(activityEducationalGoals).values(links.map(([name, code, age_group]) => ({ activity_id: activityIds[name]!, goal_id: goalIds[code]!, age_group })));

    // Desafios: one mandatory for integration with no activity, one with an activity.
    const [type] = await db.insert(challengeTypes).values({ code: 'CC', name: 'Tipo' }).returning({ id: challengeTypes.id });
    const challengeRows = await db
      .insert(challenges)
      .values([
        { code: 'CC-A', type_id: type!.id, age_group: 'cub_scouts', title: 'Com atividade', integration_age_groups: [] },
        { code: 'CC-B', type_id: type!.id, age_group: 'cub_scouts', title: 'Obrigatório sem atividade', integration_age_groups: ['cub_scouts'] },
      ])
      .returning({ id: challenges.id, code: challenges.code });
    challengeIds = Object.fromEntries(challengeRows.map((row) => [row.code, row.id]));
    await db.insert(challengeGoals).values([{ challenge_id: challengeIds['CC-A']!, goal_id: goalIds['4E.1.1']! }]);
    await db.insert(activityChallenges).values([
      { activity_id: activityIds['L1']!, challenge_id: challengeIds['CC-A']! },
      { activity_id: activityIds['L-pendente']!, challenge_id: challengeIds['CC-B']! },
    ]);

    // Programs: L1 is in two programs of the same leader and one of another (entries repeated inside a program count once).
    const [p1] = await db.insert(programs).values({ name: 'P1', start_time: '09:00', user_id: ADMIN.user.id }).returning({ id: programs.id });
    const [p2] = await db.insert(programs).values({ name: 'P2', start_time: '09:00', user_id: ADMIN.user.id, is_public: false }).returning({ id: programs.id });
    const [p3] = await db.insert(programs).values({ name: 'P3', start_time: '09:00', user_id: MEMBER.user.id }).returning({ id: programs.id });
    const entry = (program_id: string, activity_id: string, position: number) => ({
      program_id, activity_id, position, start_time: '09:00', end_time: '09:20', entry_type: 'activity' as const,
    });
    await db.insert(programEntries).values([
      entry(p1!.id, activityIds['L1']!, 1), entry(p1!.id, activityIds['L1']!, 2), entry(p2!.id, activityIds['L1']!, 1), entry(p3!.id, activityIds['L1']!, 1),
      entry(p3!.id, activityIds['E1']!, 2),
    ]);
  });

  const goalRow = (result: Awaited<ReturnType<typeof loadCoverage>>, code: string) =>
    result.areas.flatMap((area) => area.objectives.flatMap((objective) => objective.goals)).find((goal) => goal.code === code)!;

  it('counts approved activities per objective and division, and leaves out unapproved ones', async () => {
    const result = await loadCoverage();
    expect(goalRow(result, '4E.1.1').rows).toEqual([{ division: 'cub_scouts', catalogue_count: 3, programs_count: 1 }]);
  });

  it('gives a shared objective one row per division, without Dirigentes', async () => {
    const result = await loadCoverage();
    expect(goalRow(result, '4E.3-4').rows).toEqual([
      { division: 'adventurers', catalogue_count: 2, programs_count: 1 },
      { division: 'rovers', catalogue_count: 1, programs_count: 0 },
    ]);
    expect(Object.keys(result.by_division)).not.toContain('leaders');
  });

  it('totals the covered and uncovered pairs and the share', async () => {
    const result = await loadCoverage();
    // 4 pairs: 4E.1.1 Lobitos, 4E.3-4 Exploradores and Caminheiros, 4E.9 Escoteiros (no activity).
    expect(result.totals).toMatchObject({ pairs: 4, covered: 3, uncovered: 1, share: 75, programs_covered: 2 });
    expect(result.areas[0]!.totals).toMatchObject({ pairs: 4, covered: 3 });
    expect(result.by_division.scouts).toMatchObject({ pairs: 1, covered: 0, uncovered: 1, share: 0 });
  });

  it('filters by division and by area', async () => {
    const lobitos = await loadCoverage({ division: 'cub_scouts' });
    expect(lobitos.totals.pairs).toBe(1);
    expect(lobitos.areas.flatMap((area) => area.objectives.flatMap((objective) => objective.goals)).map((goal) => goal.code)).toEqual(['4E.1.1']);
    expect((await loadCoverage({ area: 'ZZ' })).totals.pairs).toBe(0);
  });

  it('lists desafios with the mandatory, empty ones first, and counts only approved activities', async () => {
    const result = await loadCoverage();
    expect(result.challenges.map((c) => [c.code, c.catalogue_count, c.integration])).toEqual([
      ['CC-B', 0, true],
      ['CC-A', 1, false],
    ]);
    expect(result.challenges[1]!.programs_count).toBe(1);
  });

  it('applies the format and focus filters to the figures', async () => {
    expect((await loadCoverage({ format_id: '00000000-0000-0000-0000-000000000000' })).totals.covered).toBe(0);
  });

  it('exports one row per pair of the current view, in a workbook with the desafios', async () => {
    const result = await loadCoverage({ division: 'adventurers' });
    expect(coverageExportRows(result)).toEqual([
      { Código: '4E.3-4', Texto: 'Meta partilhada', Área: '4E Espiritual', Divisão: 'adventurers', 'Atividades no catálogo': 2, 'Atividades em programas': 1 },
    ]);
    const workbook = XLSX.read(buildCoverageWorkbook(result), { type: 'buffer' });
    expect(workbook.SheetNames).toEqual(['Objetivos', 'Desafios']);
  });

  it('is admin only over the API, and rejects a bad filter', async () => {
    mockAuth.mockResolvedValue(null);
    expect((await coverageRoute(new NextRequest('http://localhost/api/admin/coverage'))).status).toBe(401);
    mockAuth.mockResolvedValue(MEMBER);
    expect((await coverageRoute(new NextRequest('http://localhost/api/admin/coverage'))).status).toBe(403);
    expect((await exportRoute(new NextRequest('http://localhost/api/admin/coverage/export'))).status).toBe(403);
    expect((await rankingRoute(new NextRequest('http://localhost/api/admin/ranking'))).status).toBe(403);

    mockAuth.mockResolvedValue(ADMIN);
    const ok = await coverageRoute(new NextRequest('http://localhost/api/admin/coverage?division=scouts'));
    expect(ok.status).toBe(200);
    expect((await ok.json()).data.totals.pairs).toBe(1);
    expect((await coverageRoute(new NextRequest('http://localhost/api/admin/coverage?division=leaders'))).status).toBe(400);
    expect((await coverageRoute(new NextRequest('http://localhost/api/admin/coverage?format_id=nope'))).status).toBe(400);
    const file = await exportRoute(new NextRequest('http://localhost/api/admin/coverage/export'));
    expect(file.headers.get('content-type')).toContain('spreadsheetml');
  });

  describe('ranking', () => {
    const filters = (over: Partial<ReturnType<typeof rankingQuerySchema.parse>> = {}) => rankingQuerySchema.parse(over);

    it('counts an activity once per program and once per leader', async () => {
      const result = await loadRanking(filters());
      expect(result.most_used[0]).toMatchObject({ name: 'L1', programs: 3, leaders: 2 });
      expect(result.most_used[1]).toMatchObject({ name: 'E1', programs: 1, leaders: 1 });
      expect(result.most_used).toHaveLength(2);
    });

    it('lists never-added approved activities among the least used, and leaves unapproved ones out', async () => {
      const result = await loadRanking(filters());
      const names = result.least_used.map((row) => row.name);
      expect(names).toContain('L2');
      expect(names).not.toContain('L-pendente');
      expect(result.least_used[0]!.programs).toBe(0);
    });

    it('filters by division and by period', async () => {
      const lobitos = await loadRanking(filters({ division: 'cub_scouts' }));
      expect(lobitos.most_used.map((row) => row.name)).toEqual(['L1']);
      // Everything was created now, so a 30-day window that starts a year from now counts nothing.
      const none = await loadRanking(filters({ period: '30d' }), new Date(Date.now() + 365 * 24 * 60 * 60 * 1000));
      expect(none.most_used).toEqual([]);
    });

    it('returns names and counts only', async () => {
      const text = JSON.stringify(await loadRanking(filters()));
      expect(text).not.toContain('cov-admin@example.com');
      expect(text).not.toContain('P1');
      expect(text).not.toContain(ADMIN.user.id);
    });

    it('answers over the API with the shared shape', async () => {
      const response = await rankingRoute(new NextRequest('http://localhost/api/admin/ranking?period=90d&limit=5'));
      expect(response.status).toBe(200);
      expect((await response.json()).data.filters).toMatchObject({ period: '90d', limit: 5 });
      expect((await rankingRoute(new NextRequest('http://localhost/api/admin/ranking?period=forever'))).status).toBe(400);
    });
  });
});
