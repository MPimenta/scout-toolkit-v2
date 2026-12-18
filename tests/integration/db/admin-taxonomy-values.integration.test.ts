import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { setupTestDatabase, teardownTestDatabase, resetTestDatabase } from '../../setup';
import { db } from '@/lib/db/server';
import { activities, activityFocuses, activityFormats, user } from '../../../drizzle/schema';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { DELETE, GET } from '@/app/api/admin/taxonomies/[kind]/route';

const mockAuth = vi.fn();
vi.mock('@/lib/auth/config', () => ({ auth: () => mockAuth() }));

const ADMIN = { user: { id: '550e8400-e29b-41d4-a716-446655440060', role: 'admin', email: 'tax-admin@example.com', name: 'Admin' } };
const MEMBER = { user: { id: '550e8400-e29b-41d4-a716-446655440061', role: 'user', email: 'tax-member@example.com', name: 'Membro' } };

const params = (kind: string) => ({ params: Promise.resolve({ kind }) });
const get = (kind: string) => GET(new NextRequest(`http://localhost/api/admin/taxonomies/${kind}`), params(kind));
const del = (kind: string, query: string) => DELETE(new NextRequest(`http://localhost/api/admin/taxonomies/${kind}?${query}`, { method: 'DELETE' }), params(kind));

describe('formats and focuses: usage and move before delete (DB)', () => {
  let sheetFocus = '';
  let ownFocus = '';
  let otherFocus = '';
  let sheetFormat = '';
  let ownFormat = '';

  beforeAll(async () => {
    requireLocalTestDatabase();
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  async function activity(name: string, over: Partial<typeof activities.$inferInsert>) {
    const [row] = await db
      .insert(activities)
      .values({ name, description: 'd', materials: 'm', instructions: 'i', approximate_duration_minutes: 20, effort_level: 'low', ...over })
      .returning({ id: activities.id });
    return row!.id;
  }

  const focusOf = async (id: string) => {
    const [row] = await db.select({ focus: activities.focus_id, secondary: activities.secondary_focus_id }).from(activities).where(eq(activities.id, id));
    return row!;
  };

  beforeEach(async () => {
    await resetTestDatabase();
    mockAuth.mockResolvedValue(ADMIN);
    await db.insert(user).values([
      { id: ADMIN.user.id, email: ADMIN.user.email, name: 'Admin', role: 'admin' },
      { id: MEMBER.user.id, email: MEMBER.user.email, name: 'Membro', role: 'user' },
    ]);
    const focuses = await db
      .insert(activityFocuses)
      .values([
        { code: 'coop', name: 'Cooperação', is_managed: true, position: 1 },
        { code: 'sustentabilidade', name: 'Sustentabilidade', is_managed: false, position: 2 },
        { code: 'lideranca', name: 'Liderança', is_managed: true, position: 3 },
      ])
      .returning({ id: activityFocuses.id, code: activityFocuses.code });
    sheetFocus = focuses.find((f) => f.code === 'coop')!.id;
    ownFocus = focuses.find((f) => f.code === 'sustentabilidade')!.id;
    otherFocus = focuses.find((f) => f.code === 'lideranca')!.id;
    const formats = await db
      .insert(activityFormats)
      .values([
        { code: 'jogo', name: 'Jogo', is_managed: true, position: 1 },
        { code: 'oficina', name: 'Oficina própria', is_managed: false, position: 2 },
      ])
      .returning({ id: activityFormats.id, code: activityFormats.code });
    sheetFormat = formats.find((f) => f.code === 'jogo')!.id;
    ownFormat = formats.find((f) => f.code === 'oficina')!.id;
  });

  it('lists each value with its source and how many activities use it', async () => {
    await activity('A1', { focus_id: ownFocus, format_id: ownFormat });
    await activity('A2', { focus_id: sheetFocus, secondary_focus_id: ownFocus, format_id: sheetFormat });
    const focuses = (await (await get('activity-focuses')).json()).items;
    expect(focuses.map((f: { code: string; is_managed: boolean; usage: number }) => [f.code, f.is_managed, f.usage])).toEqual([
      ['coop', true, 1],
      ['sustentabilidade', false, 2],
      ['lideranca', true, 0],
    ]);
    const formats = (await (await get('activity-formats')).json()).items;
    expect(formats.map((f: { code: string; usage: number }) => [f.code, f.usage])).toEqual([['jogo', 1], ['oficina', 1]]);
    expect((await get('sdgs')).status).toBe(404);
  });

  it('refuses to delete an own focus that is in use when no target is chosen, and changes nothing', async () => {
    await activity('A1', { focus_id: ownFocus });
    expect((await del('activity-focuses', `id=${ownFocus}`)).status).toBe(409);
    expect(await db.select().from(activityFocuses).where(eq(activityFocuses.id, ownFocus))).toHaveLength(1);
  });

  it('moves main and secondary uses to the target, then deletes the value', async () => {
    const main = await activity('Principal', { focus_id: ownFocus });
    const secondary = await activity('Secundário', { focus_id: otherFocus, secondary_focus_id: ownFocus });
    const response = await del('activity-focuses', `id=${ownFocus}&move_to=${sheetFocus}`);
    expect(response.status).toBe(200);
    expect((await response.json()).moved).toBe(2);
    expect(await focusOf(main)).toEqual({ focus: sheetFocus, secondary: null });
    expect(await focusOf(secondary)).toEqual({ focus: otherFocus, secondary: sheetFocus });
    expect(await db.select().from(activityFocuses).where(eq(activityFocuses.id, ownFocus))).toHaveLength(0);
  });

  it('drops a secondary focus that would equal the main one after the move', async () => {
    // Deleted value as main with the target as secondary, and deleted value as secondary with the target as main.
    const asMain = await activity('Main', { focus_id: ownFocus, secondary_focus_id: sheetFocus });
    const asSecondary = await activity('Sec', { focus_id: sheetFocus, secondary_focus_id: ownFocus });
    expect((await del('activity-focuses', `id=${ownFocus}&move_to=${sheetFocus}`)).status).toBe(200);
    expect(await focusOf(asMain)).toEqual({ focus: sheetFocus, secondary: null });
    expect(await focusOf(asSecondary)).toEqual({ focus: sheetFocus, secondary: null });
  });

  it('moves the activities of an own format to another format, then deletes it', async () => {
    const id = await activity('F1', { format_id: ownFormat });
    const response = await del('activity-formats', `id=${ownFormat}&move_to=${sheetFormat}`);
    expect((await response.json()).moved).toBe(1);
    const [row] = await db.select({ format: activities.format_id }).from(activities).where(eq(activities.id, id));
    expect(row!.format).toBe(sheetFormat);
    expect(await db.select().from(activityFormats).where(eq(activityFormats.id, ownFormat))).toHaveLength(0);
  });

  it('keeps sheet values read-only, and checks the target', async () => {
    await activity('A1', { focus_id: sheetFocus });
    expect((await del('activity-focuses', `id=${sheetFocus}&move_to=${otherFocus}`)).status).toBe(409);
    expect((await del('activity-focuses', `id=${ownFocus}&move_to=${ownFocus}`)).status).toBe(400);
    expect((await del('activity-focuses', `id=${ownFocus}&move_to=550e8400-e29b-41d4-a716-446655449999`)).status).toBe(404);
    // Nothing was deleted by the refused requests.
    expect(await db.select().from(activityFocuses)).toHaveLength(3);
  });

  it('deletes an unused own value without a target', async () => {
    expect((await del('activity-focuses', `id=${ownFocus}`)).status).toBe(200);
  });

  it('is admin only', async () => {
    mockAuth.mockResolvedValue(MEMBER);
    expect((await get('activity-focuses')).status).toBe(403);
    expect((await del('activity-focuses', `id=${ownFocus}&move_to=${sheetFocus}`)).status).toBe(403);
    mockAuth.mockResolvedValue(null);
    expect((await get('activity-formats')).status).toBe(401);
  });
});
