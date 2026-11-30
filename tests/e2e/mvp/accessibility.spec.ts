import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { firstActivityId } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

/**
 * Accessibility guard rail for the MVP routes (every non-MVP feature off), at desktop and phone width.
 * axe runs WCAG 2.0/2.1 A and AA, 2.2 target size and best practices. `a11y-baseline.json` lists the
 * violations that are known and still to fix, as `route @ width -> rule: node count`; a rule that is
 * not in the baseline, or that has more nodes than it, fails the test. When a fix lands, remove its
 * entry. Set A11Y_REPORT=<file> to write the current result instead of comparing.
 */
const BASELINE_FILE = path.join(__dirname, 'a11y-baseline.json');
const baseline: Record<string, Record<string, number>> = fs.existsSync(BASELINE_FILE)
  ? (JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')) as Record<string, Record<string, number>>)
  : {};
const report: Record<string, Record<string, number>> = {};

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function violationsOf(page: Page): Promise<Record<string, number>> {
  await page.waitForLoadState('networkidle');
  await page.addScriptTag({ path: require.resolve('axe-core') });
  const found = await page.evaluate(async (tags) => {
    const axe = (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: Array<{ id: string; nodes: unknown[] }> }> } }).axe;
    const result = await axe.run(document, { runOnly: { type: 'tag', values: tags }, rules: { 'target-size': { enabled: true } } });
    return result.violations.map((v) => [v.id, v.nodes.length] as const);
  }, TAGS);
  const out: Record<string, number> = Object.fromEntries(found);
  // The project target: standalone controls are at least 44 px high on a phone. Links inside a sentence are exempt.
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    const small = await page.evaluate(() => {
      const isVisible = (el: Element) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
      };
      const hitArea = (el: HTMLElement) => {
        // A checkbox or radio is clicked through its label, so the label and the box together are the target.
        const type = (el as HTMLInputElement).type;
        const label = type === 'checkbox' || type === 'radio' ? el.closest('label') : null;
        // A stretched link (an ::after covering its card) is clicked anywhere on the card.
        const stretched = el.tagName === 'A' && getComputedStyle(el, '::after').position === 'absolute';
        const card = stretched ? (el.closest('.relative, [class*="relative"]') as HTMLElement | null) : null;
        return (card ?? label ?? el).getBoundingClientRect();
      };
      return Array.from(document.querySelectorAll<HTMLElement>('button, a[href], [role="button"], input[type="checkbox"], input[type="radio"]'))
        .filter((el) => isVisible(el))
        // Visually hidden helpers and the dev-only tool buttons are not part of the product.
        .filter((el) => !el.classList.contains('sr-only') && !/devtools|Next.js/i.test(el.getAttribute('aria-label') ?? el.textContent ?? ''))
        .filter((el) => !(el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p, li, td, span, label, dd')))
        .filter((el) => hitArea(el).height < 44 - 0.5)
        .map((el) => `${el.tagName.toLowerCase()} ${Math.round(hitArea(el).width)}x${Math.round(hitArea(el).height)} "${(el.textContent || el.getAttribute('aria-label') || el.getAttribute('type') || '').trim().slice(0, 40)}"`);
    });
    if (small.length > 0) out['touch-target-44'] = small.length;
    if (process.env['A11Y_SMALL']) console.log(['SMALL ' + page.url(), ...small].join('\n  '));
  }
  return out;
}

function check(route: string, width: number, found: Record<string, number>) {
  const key = `${route} @ ${width}`;
  report[key] = found;
  if (process.env['A11Y_REPORT']) return;
  const allowed = baseline[key] ?? {};
  const worse = Object.entries(found)
    .filter(([rule, count]) => count > (allowed[rule] ?? 0))
    .map(([rule, count]) => `${rule}: ${count} (allowed ${allowed[rule] ?? 0})`);
  expect(worse, `New accessibility violations on ${key}`).toEqual([]);
}

test.afterAll(() => {
  const file = process.env['A11Y_REPORT'];
  if (!file) return;
  // Workers write their own keys; merge with what is already there.
  const existing = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>) : {};
  fs.writeFileSync(file, JSON.stringify({ ...existing, ...report }, null, 2));
});

for (const width of [1280, 390]) {
  test.describe(`MVP accessibility at ${width}px`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 800 } });
    test.setTimeout(120_000);

    test('guest pages', async ({ page, request }) => {
      const activityId = await firstActivityId(request);
      for (const route of ['/home', '/activities', `/activities/${activityId}`, '/auth/signin', '/about', '/privacy']) {
        await page.goto(route);
        check(route.replace(activityId, '[id]'), width, await violationsOf(page));
      }
    });

    test('member pages', async ({ page }) => {
      const login = await signInE2E(page.request, { name: 'Chefe Acessibilidade' });
      test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
      const created = await page.request.post('/api/programs', { data: { name: 'Programa acessibilidade', start_time: '09:00', is_public: false } });
      const programId = ((await created.json()) as { program: { id: string } }).program.id;
      try {
        for (const route of ['/programs', `/programs/${programId}`, `/programs/${programId}/edit`]) {
          await page.goto(route);
          check(route.replace(programId, '[id]'), width, await violationsOf(page));
        }
      } finally {
        await page.request.delete(`/api/programs/${programId}`);
        await signOutE2E(page.request);
      }
    });

    test('admin pages', async ({ page }) => {
      const login = await signInE2E(page.request, { name: 'Admin Acessibilidade', role: 'admin' });
      test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
      try {
        for (const route of ['/admin', '/admin/atividades', '/admin/atividades/nova', '/admin/utilizadores', '/admin/estatisticas/cobertura', '/admin/estatisticas/ranking', '/admin/notas-de-versao']) {
          await page.goto(route);
          check(route, width, await violationsOf(page));
        }
      } finally {
        await signOutE2E(page.request);
      }
    });
  });
}

test.describe('Skip link', () => {
  test('is the first tab stop and moves focus into the main content', async ({ page }) => {
    await page.goto('/activities');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Saltar para o conteúdo' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.querySelector('main')?.contains(document.activeElement))).toBe(true);
  });
});
