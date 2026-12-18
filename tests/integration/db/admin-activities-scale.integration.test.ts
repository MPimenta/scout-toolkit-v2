import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { setupTestDatabase, teardownTestDatabase, resetTestDatabase } from '../../setup';
import { db } from '@/lib/db/server';
import {
  activities,
  activityAgeGroups,
  activityChallenges,
  activityEducationalGoals,
  activityFormats,
  activityFocuses,
  activityGroupSizes,
  activityLocations,
  activitySdgs,
  challengeTypes,
  challenges,
  editSuggestions,
  educationalAreas,
  educationalGoals,
  programEntries,
  programs,
  reviews,
  sdgs,
  user,
} from '../../../drizzle/schema';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { GET as listRoute } from '@/app/api/admin/activities/route';
import { POST as bulkRoute } from '@/app/api/admin/activities/bulk/route';
import { POST as duplicateRoute } from '@/app/api/admin/activities/[id]/duplicate/route';
import { GET as dependenciesRoute } from '@/app/api/admin/activities/[id]/dependencies/route';

const mockAuth = vi.fn();
vi.mock('@/lib/auth/config', () => ({ auth: () => mockAuth() }));

const ADMIN = { user: { id: '550e8400-e29b-41d4-a716-446655440050', role: 'admin', email: 'scale-admin@example.com', name: 'Admin' } };
const MEMBER = { user: { id: '550e8400-e29b-41d4-a716-446655440051', role: 'user', email: 'scale-member@example.com', name: 'Membro' } };

function json(url: string, body?: unknown) {
  return new NextRequest(`http://localhost${url}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const idParams = (id: string) => ({ params: Promise.resolve({ id }) });

describe('admin activities at scale (DB)', () => {
  let ids: Record<string, string> = {};
  let formatId = '';
  let focusId = '';

  beforeAll(async () => {
    requireLocalTestDatabase();
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  async function activity(name: string, over: Partial<typeof activities.$inferInsert> = {}, groups: string[] = ['scouts']) {
    const [row] = await db
      .insert(activities)
      .values({ name, description: 'd', materials: 'm', instructions: 'i', approximate_duration_minutes: 20, effort_level: 'low', ...over })
      .returning({ id: activities.id });
    await db.insert(activityAgeGroups).values(groups.map((age_group) => ({ activity_id: row!.id, age_group: age_group as 'scouts' })));
    ids[name] = row!.id;
    return row!.id;
  }

  beforeEach(async () => {
    await resetTestDatabase();
    ids = {};
    mockAuth.mockResolvedValue(ADMIN);
    await db.insert(user).values([
      { id: ADMIN.user.id, email: ADMIN.user.email, name: 'Admin', role: 'admin' },
      { id: MEMBER.user.id, email: MEMBER.user.email, name: 'Membro', role: 'user' },
    ]);
    const [format] = await db.insert(activityFormats).values({ code: 'jogo', name: 'Jogo' }).returning({ id: activityFormats.id });
    const [focus] = await db.insert(activityFocuses).values({ code: 'coop', name: 'Cooperação' }).returning({ id: activityFocuses.id });
    formatId = format!.id;
    focusId = focus!.id;
  });

  it('says what each activity lacks and filters by it', async () => {
    const [area] = await db.insert(educationalAreas).values({ name: 'A', icon: 'x', code: 'AA' }).returning({ id: educationalAreas.id });
    const [goal] = await db.insert(educationalGoals).values({ area_id: area!.id, title: 'M', code: 'AA.1' }).returning({ id: educationalGoals.id });
    // Complete: image, objective, format, focus and both risk levels.
    const full = await activity('Completa', { image_url: '/x.png', format_id: formatId, focus_id: focusId, physical_risk_level: 'low', psychological_risk_level: 'low' });
    await db.insert(activityEducationalGoals).values({ activity_id: full, goal_id: goal!.id, age_group: 'scouts' });
    await activity('Nua');
    // Only for Dirigentes: it has no objectives by design, so that is not a gap.
    await activity('Para dirigentes', { image_url: '/y.png', format_id: formatId, focus_id: focusId, physical_risk_level: 'low', psychological_risk_level: 'low' }, ['leaders']);

    const all = await (await listRoute(json('/api/admin/activities?q=' + encodeURIComponent('')))).json();
    const byName = Object.fromEntries(all.activities.map((row: { name: string; missing: string[] }) => [row.name, row.missing]));
    expect(byName['Completa']).toEqual([]);
    expect(byName['Nua']).toEqual(['image', 'objectives', 'format', 'focus', 'risk']);
    expect(byName['Para dirigentes']).toEqual([]);

    const noImage = await (await listRoute(json('/api/admin/activities?missing=image'))).json();
    expect(noImage.activities.map((row: { name: string }) => row.name)).toEqual(['Nua']);
    const noObjectives = await (await listRoute(json('/api/admin/activities?missing=objectives'))).json();
    expect(noObjectives.total).toBe(1);
  });

  it('filters by format, focus, division and source, and keeps paging working', async () => {
    await activity('Jogo escoteiros', { format_id: formatId, focus_id: focusId }, ['scouts']);
    await activity('Outra coisa', {}, ['rovers']);
    expect((await (await listRoute(json(`/api/admin/activities?format_id=${formatId}`))).json()).total).toBe(1);
    expect((await (await listRoute(json(`/api/admin/activities?focus_id=${focusId}`))).json()).total).toBe(1);
    expect((await (await listRoute(json('/api/admin/activities?division=rovers'))).json()).total).toBe(1);
    expect((await listRoute(json('/api/admin/activities?division=nope'))).status).toBe(400);
    expect((await listRoute(json('/api/admin/activities?missing=nope'))).status).toBe(400);
  });

  it('approves and unapproves many at once, counting only the ones that changed', async () => {
    const a = await activity('A', { is_approved: false });
    const b = await activity('B', { is_approved: false });
    const c = await activity('C', { is_approved: true });
    const approved = await (await bulkRoute(json('/api/admin/activities/bulk', { action: 'approve', ids: [a, b, c] }))).json();
    expect(approved.data.affected).toBe(2);
    const unapproved = await (await bulkRoute(json('/api/admin/activities/bulk', { action: 'unapprove', ids: [a] }))).json();
    expect(unapproved.data.affected).toBe(1);
    const [row] = await db.select({ approved: activities.is_approved }).from(activities).where(eq(activities.id, a));
    expect(row!.approved).toBe(false);
  });

  it('refuses a bulk delete as a whole when a program uses one of the activities, and says which', async () => {
    const used = await activity('Usada');
    const free = await activity('Livre');
    const [program] = await db.insert(programs).values({ name: 'P', start_time: '09:00', user_id: MEMBER.user.id }).returning({ id: programs.id });
    await db.insert(programEntries).values({ program_id: program!.id, activity_id: used, position: 1, start_time: '09:00', end_time: '09:20', entry_type: 'activity' });

    const response = await bulkRoute(json('/api/admin/activities/bulk', { action: 'delete', ids: [used, free] }));
    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error.details.blockers).toEqual([{ id: used, name: 'Usada', programs: 1, reviews: 0, suggestions: 0 }]);
    expect(await db.select().from(activities)).toHaveLength(2);

    const ok = await bulkRoute(json('/api/admin/activities/bulk', { action: 'delete', ids: [free] }));
    expect(ok.status).toBe(200);
    expect((await ok.json()).data.affected).toBe(1);
  });

  it('validates the bulk request: ids, count and action', async () => {
    expect((await bulkRoute(json('/api/admin/activities/bulk', { action: 'approve', ids: [] }))).status).toBe(400);
    expect((await bulkRoute(json('/api/admin/activities/bulk', { action: 'approve', ids: ['x'] }))).status).toBe(400);
    expect((await bulkRoute(json('/api/admin/activities/bulk', { action: 'burn', ids: [ADMIN.user.id] }))).status).toBe(400);
    const many = Array.from({ length: 201 }, (_, i) => `550e8400-e29b-41d4-a716-${String(i).padStart(12, '0')}`);
    expect((await bulkRoute(json('/api/admin/activities/bulk', { action: 'approve', ids: many }))).status).toBe(400);
  });

  it('duplicates an activity as an unapproved copy with its relations, without the code or any program reference', async () => {
    const source = await activity('Original', { is_approved: true, external_id: 'ATV-9999', external_hash: 'abc', format_id: formatId, focus_id: focusId }, ['scouts', 'rovers']);
    await db.insert(activityGroupSizes).values({ activity_id: source, group_size: 'small' });
    await db.insert(activityLocations).values({ activity_id: source, location: 'outside' });
    const [area] = await db.insert(educationalAreas).values({ name: 'A', icon: 'x', code: 'AA' }).returning({ id: educationalAreas.id });
    const [goal] = await db.insert(educationalGoals).values({ area_id: area!.id, title: 'M', code: 'AA.1' }).returning({ id: educationalGoals.id });
    await db.insert(activityEducationalGoals).values({ activity_id: source, goal_id: goal!.id, age_group: 'scouts', observable_behaviour: 'Observa' });
    const [sdg] = await db.insert(sdgs).values({ number: 3, name: 'Saúde', description: 'd', icon_url: '/s.png' }).returning({ id: sdgs.id });
    await db.insert(activitySdgs).values({ activity_id: source, sdg_id: sdg!.id, justification: 'Porque sim' });
    const [type] = await db.insert(challengeTypes).values({ code: 'CC', name: 'T' }).returning({ id: challengeTypes.id });
    const [challenge] = await db.insert(challenges).values({ code: 'CC-1', type_id: type!.id, age_group: 'scouts', title: 'Desafio' }).returning({ id: challenges.id });
    await db.insert(activityChallenges).values({ activity_id: source, challenge_id: challenge!.id });
    const [program] = await db.insert(programs).values({ name: 'P', start_time: '09:00', user_id: MEMBER.user.id }).returning({ id: programs.id });
    await db.insert(programEntries).values({ program_id: program!.id, activity_id: source, position: 1, start_time: '09:00', end_time: '09:20', entry_type: 'activity' });

    const response = await duplicateRoute(json(`/api/admin/activities/${source}/duplicate`, {}), idParams(source));
    expect(response.status).toBe(201);
    const { data } = await response.json();
    expect(data.name).toBe('Original (cópia)');

    const [copy] = await db.select().from(activities).where(eq(activities.id, data.id));
    expect(copy).toMatchObject({ is_approved: false, external_id: null, external_hash: null, format_id: formatId, created_by: ADMIN.user.id });
    expect((await db.select().from(activityAgeGroups).where(eq(activityAgeGroups.activity_id, data.id))).map((r) => r.age_group).sort()).toEqual(['rovers', 'scouts']);
    expect(await db.select().from(activityGroupSizes).where(eq(activityGroupSizes.activity_id, data.id))).toHaveLength(1);
    expect(await db.select().from(activityLocations).where(eq(activityLocations.activity_id, data.id))).toHaveLength(1);
    expect((await db.select().from(activityEducationalGoals).where(eq(activityEducationalGoals.activity_id, data.id)))[0]).toMatchObject({ observable_behaviour: 'Observa' });
    expect(await db.select().from(activitySdgs).where(eq(activitySdgs.activity_id, data.id))).toHaveLength(1);
    expect(await db.select().from(activityChallenges).where(eq(activityChallenges.activity_id, data.id))).toHaveLength(1);
    expect(await db.select().from(programEntries).where(eq(programEntries.activity_id, data.id))).toHaveLength(0);

    expect((await duplicateRoute(json('/api/admin/activities/550e8400-e29b-41d4-a716-446655449999/duplicate', {}), idParams('550e8400-e29b-41d4-a716-446655449999'))).status).toBe(404);
  });

  it('shows what depends on an activity before it is deleted', async () => {
    const id = await activity('Com dependências');
    const [program] = await db.insert(programs).values({ name: 'P1', start_time: '09:00', user_id: MEMBER.user.id }).returning({ id: programs.id });
    const [program2] = await db.insert(programs).values({ name: 'P2', start_time: '09:00', user_id: ADMIN.user.id }).returning({ id: programs.id });
    for (const [programId, position] of [[program!.id, 1], [program!.id, 2], [program2!.id, 1]] as const) {
      await db.insert(programEntries).values({ program_id: programId, activity_id: id, position, start_time: '09:00', end_time: '09:20', entry_type: 'activity' });
    }
    await db.insert(reviews).values({ activity_id: id, user_id: MEMBER.user.id, rating: 5 });
    await db.insert(editSuggestions).values({ activity_id: id, user_id: MEMBER.user.id, field: 'name', suggested_value: 'Novo' });

    const response = await dependenciesRoute(json(`/api/admin/activities/${id}/dependencies`), idParams(id));
    expect((await response.json()).data).toEqual({ id, name: 'Com dependências', programs: 2, reviews: 1, suggestions: 1 });
  });

  it('refuses members on every new route', async () => {
    mockAuth.mockResolvedValue(MEMBER);
    const id = await activity('X');
    expect((await bulkRoute(json('/api/admin/activities/bulk', { action: 'approve', ids: [id] }))).status).toBe(403);
    expect((await duplicateRoute(json(`/api/admin/activities/${id}/duplicate`, {}), idParams(id))).status).toBe(403);
    expect((await dependenciesRoute(json(`/api/admin/activities/${id}/dependencies`), idParams(id))).status).toBe(403);
  });
});
