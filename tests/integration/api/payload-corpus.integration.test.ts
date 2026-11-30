import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as listActivities } from '@/app/api/activities/route';
import { GET as listPublicPrograms } from '@/app/api/programs/public/route';
import { GET as listAdminUsers } from '@/app/api/admin/users/route';
import { GET as listAdminActivities } from '@/app/api/admin/activities/route';
import { withTestDatabase, type TestDatabaseHandle } from '../../helpers/database';
import { requireLocalTestDatabase } from '../../helpers/local-test-db';

const mockAuth = vi.fn();

vi.mock('@/lib/auth/config', () => ({
  auth: () => mockAuth(),
}));

/** Hostile text for every search box: SQL, LIKE wildcards, script, path and template tricks, very long and odd input. */
const PAYLOADS = [
  "' OR '1'='1",
  "'; DROP TABLE activities; --",
  '" OR ""="',
  '1; SELECT pg_sleep(5)--',
  "%' AND 1=CAST((SELECT version()) AS int) --",
  '%',
  '_',
  String.fromCharCode(92),
  String.fromCharCode(92) + '%',
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  '${7*7}',
  '{{7*7}}',
  '../../etc/passwd',
  String.fromCharCode(0),
  'a'.repeat(5000),
  '😀'.repeat(300),
  '%00%0d%0aSet-Cookie: x=1',
];

const ADMIN = { user: { id: '550e8400-e29b-41d4-a716-446655440030', role: 'admin', email: 'admin-payload@escoteiros.pt', name: 'Admin' } };

function assertClean(status: number, text: string, label: string) {
  expect(status, `${label}: no server error`).toBeLessThan(500);
  expect(text, `${label}: no stack trace`).not.toMatch(/\n\s+at\s+\S+.*\(|node_modules|drizzle-orm|postgres\.js/i);
  expect(text, `${label}: no SQL text`).not.toMatch(/select\s+.+\s+from\s+"/i);
}

describe('hostile search text', () => {
  let cleanup: () => Promise<void>;
  let db: TestDatabaseHandle['db'];

  beforeAll(async () => {
    requireLocalTestDatabase();
    const setup = await withTestDatabase();
    db = setup.db;
    cleanup = setup.cleanup;
    void db;
    mockAuth.mockResolvedValue(ADMIN);
  });

  afterAll(async () => {
    if (cleanup) await cleanup();
  });

  for (const payload of PAYLOADS) {
    const label = JSON.stringify(payload.length > 40 ? `${payload.slice(0, 20)}… (${payload.length})` : payload);

    it(`catalogue search ${label}`, async () => {
      const response = await listActivities(new NextRequest(`http://localhost:3000/api/activities?search=${encodeURIComponent(payload)}`));
      assertClean(response.status, await response.text(), 'activities');
    });

    it(`public programme search ${label}`, async () => {
      const response = await listPublicPrograms(new NextRequest(`http://localhost:3000/api/programs/public?search=${encodeURIComponent(payload)}`));
      assertClean(response.status, await response.text(), 'programs/public');
    });

    it(`admin user search ${label}`, async () => {
      const response = await listAdminUsers(new NextRequest(`http://localhost:3000/api/admin/users?q=${encodeURIComponent(payload)}`));
      assertClean(response.status, await response.text(), 'admin/users');
    });

    it(`admin activity search ${label}`, async () => {
      const response = await listAdminActivities(new NextRequest(`http://localhost:3000/api/admin/activities?q=${encodeURIComponent(payload)}&status=pending`));
      assertClean(response.status, await response.text(), 'admin/activities');
    });
  }

  it('a LIKE wildcard in the search is matched as text, not as "everything"', async () => {
    const all = await (await listAdminActivities(new NextRequest('http://localhost:3000/api/admin/activities'))).json();
    const percent = await (await listAdminActivities(new NextRequest('http://localhost:3000/api/admin/activities?q=%25'))).json();
    // No activity is named "%": the wildcard must not return the whole table.
    expect(percent.total).toBeLessThanOrEqual(all.total);
    expect(percent.total).toBe(0);
  });
});
