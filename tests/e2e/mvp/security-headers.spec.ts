import { expect, test } from '@playwright/test';
import { firstActivityId } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

/** Response headers on every page, and no page that would be blocked by the report-only policy. */
test.describe('Security headers', () => {
  test('pages and APIs carry the headers', async ({ request }) => {
    for (const path of ['/home', '/activities', '/api/health']) {
      const response = await request.get(path);
      const headers = response.headers();
      expect(headers['x-content-type-options'], path).toBe('nosniff');
      expect(headers['x-frame-options'], path).toBe('DENY');
      expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
      expect(headers['permissions-policy'], path).toContain('camera=()');
      expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'");
      expect(headers['content-security-policy-report-only'], path).toContain("default-src 'self'");
      expect(headers['content-security-policy-report-only'], path).toContain("worker-src 'self'");
      expect(headers['content-security-policy-report-only'], path).toContain("manifest-src 'self'");
    }
  });

  test('the page policy reports nothing on the main screens', async ({ page, request }) => {
    test.setTimeout(150_000);
    const violations: string[] = [];
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) => {
        (window as unknown as { __csp: string[] }).__csp = [...((window as unknown as { __csp?: string[] }).__csp ?? []), `${event.violatedDirective} ${event.blockedURI}`];
      });
    });
    const collect = async () => {
      const found = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);
      violations.push(...found);
    };

    const activityId = await firstActivityId(request);
    for (const path of ['/home', '/activities', `/activities/${activityId}`, '/about', '/privacy', '/auth/signin']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await collect();
    }

    const login = await signInE2E(page.request, { name: 'Chefe CSP' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      const created = await page.request.post('/api/programs', { data: { name: 'Programa CSP', start_time: '09:00', is_public: false } });
      const programId = ((await created.json()) as { program: { id: string } }).program.id;
      for (const path of ['/programs', `/programs/${programId}`, `/programs/${programId}/edit`]) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        await collect();
      }
      await page.request.delete(`/api/programs/${programId}`);
    } finally {
      await signOutE2E(page.request);
    }
    // The dev server's own tools are not part of the product.
    expect(violations.filter((v) => !/webpack|turbopack|_next\/static\/development|devtools/i.test(v))).toEqual([]);
  });
});
