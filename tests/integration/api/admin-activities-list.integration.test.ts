import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { like } from 'drizzle-orm';
import { GET } from '@/app/api/admin/activities/route';
import { withTestDatabase, type TestDatabaseHandle } from '../../helpers/database';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';
import { activities, user } from '../../../drizzle/schema';

const mockAuth = vi.fn();

vi.mock('@/lib/auth/config', () => ({
  auth: () => mockAuth(),
}));

const ADMIN_ID = '550e8400-e29b-41d4-a716-446655440020';
const MEMBER_ID = '550e8400-e29b-41d4-a716-446655440021';
const PREFIX = 'Lista admin teste';

function list(query = '') {
  return GET(new NextRequest(`http://localhost:3000/api/admin/activities${query}`));
}

/** The list is scoped to this file's activities with a search term, because other test files share the database. */
async function listMine(extra = '') {
  const response = await list(`?q=${encodeURIComponent(PREFIX)}${extra}`);
  return { response, body: (await response.json()) as { activities: { name: string; is_approved: boolean; external_id: string | null }[]; total: number; limit: number; offset: number } };
}

describe('Admin activities list', () => {
  let db: TestDatabaseHandle['db'];
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    requireLocalTestDatabase();
    const setup = await withTestDatabase();
    db = setup.db;
    cleanup = setup.cleanup;
  });

  afterAll(async () => {
    if (cleanup) await cleanup();
  });

  beforeEach(async () => {
    mockAuth.mockResolvedValue({ user: { id: ADMIN_ID, role: 'admin', email: 'admin-list@escoteiros.pt', name: 'Admin' } });
    await db.insert(user).values([
      { id: ADMIN_ID, email: 'admin-list@escoteiros.pt', name: 'Admin', role: 'admin' },
      { id: MEMBER_ID, email: 'member-list@escoteiros.pt', name: 'Membro', role: 'user' },
    ]);
    // 120 activities: every third one is pending, and the first has a code.
    const rows = Array.from({ length: 120 }, (_, index) => ({
      name: `${PREFIX} ${String(index + 1).padStart(3, '0')}`,
      description: 'Descrição',
      materials: 'Nada',
      instructions: 'Passos.',
      approximate_duration_minutes: 20,
      effort_level: 'medium' as const,
      is_approved: index % 3 !== 0,
      external_id: index === 0 ? 'ATV-9001' : null,
    }));
    await db.insert(activities).values(rows);
  });

  afterEach(async () => {
    await db.delete(activities).where(like(activities.name, `${PREFIX}%`));
    await db.delete(user);
  });

  it('refuses guests and members', async () => {
    mockAuth.mockResolvedValue(null);
    expect((await list()).status).toBe(401);
    mockAuth.mockResolvedValue({ user: { id: MEMBER_ID, role: 'user', email: 'member-list@escoteiros.pt', name: 'Membro' } });
    expect((await list()).status).toBe(403);
  });

  it('pages 120 activities with the total, 50 at a time', async () => {
    const first = await listMine();
    expect(first.response.status).toBe(200);
    expect(first.body.total).toBe(120);
    expect(first.body.activities).toHaveLength(50);
    const third = await listMine('&offset=100');
    expect(third.body.activities).toHaveLength(20);
    const names = new Set([...first.body.activities, ...third.body.activities].map((row) => row.name));
    expect(names.size).toBe(70);
  });

  it('filters by status', async () => {
    const pending = await listMine('&status=pending&limit=100');
    expect(pending.body.total).toBe(40);
    expect(pending.body.activities.every((row) => !row.is_approved)).toBe(true);
    const published = await listMine('&status=published&limit=100');
    expect(published.body.total).toBe(80);
    expect(published.body.activities.every((row) => row.is_approved)).toBe(true);
    const legacy = await list(`?pending=true&q=${encodeURIComponent(PREFIX)}`);
    expect((await legacy.json()).total).toBe(40);
  });

  it('searches by name and by code, and treats % and _ as plain text', async () => {
    const byName = await list(`?q=${encodeURIComponent(`${PREFIX} 042`)}`);
    expect((await byName.json()).total).toBe(1);
    const byCode = await list('?q=ATV-9001');
    const codeBody = await byCode.json();
    expect(codeBody.total).toBe(1);
    expect(codeBody.activities[0].name).toBe(`${PREFIX} 001`);
    const percent = await list('?q=%25');
    expect((await percent.json()).total).toBe(0);
  });

  it('caps the page size and ignores a bad offset', async () => {
    const big = await listMine('&limit=1000');
    expect(big.body.limit).toBe(100);
    const bad = await listMine('&offset=-5&limit=abc');
    expect(bad.body.offset).toBe(0);
    expect(bad.body.activities).toHaveLength(50);
  });
});
