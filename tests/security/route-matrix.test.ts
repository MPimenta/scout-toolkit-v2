import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Route-by-route access matrix for every API route, checked against the source.
 *
 * Each route file under src/app/api is listed here with how it is protected. The test fails when
 * a route is added without being classified, when a classified route is gone, and when a route's
 * code does not contain the guard its class promises. It reads the sources, so it runs without a
 * server; tests/e2e/security/access.spec.ts then calls the admin routes as a guest and a member.
 *
 * Classes
 *  - public:        reads only, open to everyone (no state-changing method may be exported)
 *  - mixed:         reads are open, writes check the session inside the handler
 *  - session:       every method needs a signed-in user
 *  - admin:         every method needs an admin (requireAdminApi, or requireReviewerApi for the review queue)
 *  - secret:        needs a shared secret in the Authorization header (the scheduled purge)
 *  - cookie:        changes only a cookie of the caller (usage opt-out)
 *  - test-only:     answers only when E2E_LOGIN=1 and never in production
 *  - auth-provider: handled by Auth.js
 *  - guest-write:   writes open to guests on purpose, with a rate limit (issue reports)
 */
type Access = 'public' | 'mixed' | 'session' | 'admin' | 'secret' | 'cookie' | 'test-only' | 'auth-provider' | 'guest-write';

const MATRIX: Record<string, Access> = {
  'activities': 'mixed',
  'activities/[id]': 'mixed',
  'activities/[id]/ratings': 'mixed',
  'activities/[id]/ratings/[reviewId]/reactions': 'session',
  'activities/[id]/ratings/[reviewId]/replies': 'mixed',
  'activities/[id]/ratings/[reviewId]/replies/[replyId]': 'session',
  'activities/[id]/ratings/[reviewId]/replies/[replyId]/reactions': 'session',
  'activities/[id]/ratings/[reviewId]/vote': 'session',
  'activities/[id]/suggestions': 'mixed',
  'activities/mine': 'session',
  'admin/activities': 'admin',
  'admin/activities/[id]': 'admin',
  'admin/activities/[id]/dependencies': 'admin',
  'admin/activities/[id]/duplicate': 'admin',
  'admin/activities/bulk': 'admin',
  'admin/activities/images': 'admin',
  'admin/coverage': 'admin',
  'admin/coverage/export': 'admin',
  'admin/ranking': 'admin',
  'admin/reports': 'admin',
  'admin/reports/[id]': 'admin',
  'admin/review/findings/[id]': 'admin',
  'admin/review/import': 'admin',
  'admin/review/proposals': 'admin',
  'admin/review/refresh': 'admin',
  'admin/review/runs': 'admin',
  'admin/review/summary': 'admin',
  'admin/stats': 'admin',
  'admin/suggestions': 'admin',
  'admin/suggestions/[id]/review': 'admin',
  'admin/taxonomies/[kind]': 'admin',
  'admin/usage/summary': 'admin',
  'admin/users': 'admin',
  'admin/users/[id]': 'admin',
  'auth/[...nextauth]': 'auth-provider',
  'docs.json': 'public',
  'e2e/session': 'test-only',
  'health': 'public',
  'metrics': 'admin',
  'notifications': 'session',
  'notifications/[id]': 'session',
  'programs': 'session',
  'programs/[id]': 'session',
  'programs/[id]/entries': 'session',
  'programs/[id]/export/excel': 'session',
  'programs/[id]/export/pdf': 'session',
  'programs/[id]/orgo': 'session',
  'programs/[id]/orgo/attendance': 'session',
  'programs/[id]/orgo/options': 'session',
  'programs/[id]/orgo/retry': 'session',
  'programs/public': 'public',
  'programs/public/[id]': 'public',
  'programs/public/[id]/copy': 'session',
  'reports': 'guest-write',
  'taxonomies/activity-focuses': 'public',
  'taxonomies/activity-formats': 'public',
  'taxonomies/activity-sources': 'public',
  'sources': 'public',
  'taxonomies/challenges': 'public',
  'taxonomies/educational-areas': 'public',
  'taxonomies/educational-goals': 'public',
  'taxonomies/sdgs': 'public',
  'uploads/activity-image': 'session',
  'usage/events': 'mixed',
  'usage/opt-out': 'cookie',
  'usage/purge': 'secret',
};

const API_DIR = path.join(process.cwd(), 'src', 'app', 'api');

function routeFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(full);
    return entry.name === 'route.ts' ? [full] : [];
  });
}

const ROUTES = routeFiles(API_DIR).map((file) => ({
  route: path.relative(API_DIR, path.dirname(file)).split(path.sep).join('/'),
  source: fs.readFileSync(file, 'utf8'),
}));

const WRITE_METHOD = /export\s+(?:const|async\s+function)\s+(POST|PUT|PATCH|DELETE)\b/;
const SESSION_CHECK = /\bauth\(\)|getSession\(|requireAuth\(|getCurrentUser\(|requireAdminApi\(|requireReviewerApi\(/;
const ADMIN_CHECK = /requireAdminApi\(|requireReviewerApi\(/;

describe('API access matrix', () => {
  it('lists every API route and nothing that no longer exists', () => {
    const found = ROUTES.map((r) => r.route).sort();
    const listed = Object.keys(MATRIX).sort();
    expect(found.filter((route) => !(route in MATRIX)), 'routes missing from the matrix').toEqual([]);
    expect(listed.filter((route) => !found.includes(route)), 'matrix entries without a route').toEqual([]);
  });

  it('keeps everything under /api/admin classed as admin', () => {
    const wrong = Object.entries(MATRIX).filter(([route, access]) => route.startsWith('admin/') && access !== 'admin');
    expect(wrong).toEqual([]);
  });

  for (const { route, source } of ROUTES) {
    const access = MATRIX[route];
    if (!access) continue;

    it(`${route} (${access}) has the guard its class promises`, () => {
      switch (access) {
        case 'admin':
          expect(ADMIN_CHECK.test(source), 'no admin guard in the route').toBe(true);
          // Every exported handler must be reached only after the guard: the guard call count is at least the handler count.
          {
            const handlers = (source.match(/export\s+(?:const|async\s+function)\s+(?:GET|POST|PUT|PATCH|DELETE)\b/g) ?? []).length;
            const guards = (source.match(/requireAdminApi\(|requireReviewerApi\(/g) ?? []).length;
            expect(guards, 'a handler without its own admin guard').toBeGreaterThanOrEqual(handlers);
          }
          break;
        case 'session':
          expect(SESSION_CHECK.test(source), 'no session check in the route').toBe(true);
          break;
        case 'mixed':
          expect(SESSION_CHECK.test(source), 'writes must check the session').toBe(true);
          break;
        case 'public':
          expect(WRITE_METHOD.test(source), 'a public route must not export a state-changing method').toBe(false);
          break;
        case 'secret':
          expect(source).toContain('CRON_SECRET');
          expect(source).toMatch(/authorization/i);
          break;
        case 'cookie':
          expect(source).not.toMatch(/\bdb\./);
          break;
        case 'test-only':
          expect(source).toContain('E2E_LOGIN');
          expect(source).toMatch(/NODE_ENV'\]\s*!==\s*'production'/);
          break;
        case 'guest-write':
          expect(source, 'guest writes need a rate limit').toMatch(/rate|429|limit/i);
          break;
        case 'auth-provider':
          expect(source).toMatch(/handlers|GET|POST/);
          break;
      }
    });
  }
});
