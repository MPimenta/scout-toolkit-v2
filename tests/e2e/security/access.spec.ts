import { expect, test } from '@playwright/test';
import { signInE2E, signOutE2E } from '../helpers/session';

/**
 * Access checks over HTTP with every feature on: the admin API refuses a guest (401) and a member (403),
 * a browser request from another origin is refused, and the usual probes give a clean answer.
 */
const ADMIN_READS = [
  '/api/admin/activities',
  '/api/admin/stats',
  '/api/admin/users',
  '/api/admin/reports',
  '/api/admin/suggestions',
  '/api/admin/usage/summary',
  '/api/admin/review/summary',
  '/api/admin/review/proposals',
  '/api/metrics',
];

test.describe('Access control over HTTP', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Security checks run once, on desktop Chromium');
  });

  test('a guest is refused on every admin read', async ({ request }) => {
    for (const path of ADMIN_READS) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(401);
    }
  });

  test('a member is refused on every admin read, and on admin writes', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Chefe Sem Poderes' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      for (const path of ADMIN_READS) {
        expect((await page.request.get(path)).status(), path).toBe(403);
      }
      expect((await page.request.post('/api/admin/activities', { data: {} })).status()).toBe(403);
      expect((await page.request.patch('/api/admin/users/00000000-0000-0000-0000-000000000000', { data: { role: 'admin' } })).status()).toBe(403);
      expect((await page.request.post('/api/admin/review/refresh')).status()).toBe(403);
    } finally {
      await signOutE2E(page.request);
    }
  });

  test('a state-changing request from another origin is refused, even when signed in', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Chefe Cross Site' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      const foreign = await page.request.post('/api/programs', {
        data: { name: 'Programa de outra origem', start_time: '09:00', is_public: false },
        headers: { origin: 'https://evil.example' },
      });
      expect(foreign.status()).toBe(403);
      const own = await page.request.get('/api/programs');
      const { programs } = (await own.json()) as { programs?: { name: string }[] };
      expect((programs ?? []).some((program) => program.name === 'Programa de outra origem')).toBe(false);
    } finally {
      await signOutE2E(page.request);
    }
  });

  test('another user cannot read or change a program they do not own', async ({ page, browser }) => {
    const owner = await signInE2E(page.request, { name: 'Dono do Programa' });
    test.skip(owner.status() === 404, 'E2E session helper is disabled (production)');
    const created = await page.request.post('/api/programs', { data: { name: 'Programa privado', start_time: '09:00', is_public: false } });
    const programId = ((await created.json()) as { program: { id: string } }).program.id;

    const other = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    try {
      const otherPage = await other.newPage();
      await signInE2E(otherPage.request, { name: 'Outro Chefe' });
      expect([403, 404]).toContain((await otherPage.request.get(`/api/programs/${programId}`)).status());
      expect([403, 404]).toContain((await otherPage.request.put(`/api/programs/${programId}`, { data: { name: 'Roubado', start_time: '09:00', is_public: false } })).status());
      expect([403, 404]).toContain((await otherPage.request.delete(`/api/programs/${programId}`)).status());
      expect([403, 404]).toContain((await otherPage.request.get(`/api/programs/${programId}/export/excel`)).status());
    } finally {
      await other.close();
      await page.request.delete(`/api/programs/${programId}`);
      await signOutE2E(page.request);
    }
  });

  test('the sign-in callbackUrl cannot send a user to another site', async ({ request }) => {
    const response = await request.get('/api/auth/signin?callbackUrl=https://evil.example/phish', { maxRedirects: 0 });
    const location = response.headers()['location'] ?? '';
    expect(location).not.toContain('evil.example/phish');
    const html = response.status() === 200 ? await response.text() : '';
    expect(html).not.toContain('https://evil.example/phish');
  });
});
