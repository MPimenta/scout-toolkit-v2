import { expect, test, type Page } from '@playwright/test';
import pt from '../../../src/messages/pt.json';
import en from '../../../src/messages/en.json';
import fr from '../../../src/messages/fr.json';
import { firstActivityId } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'string') out[`${prefix}${key}`] = value;
    else Object.assign(out, flatten(value, `${prefix}${key}.`));
  }
  return out;
}

const catalogues = { pt: flatten(pt), en: flatten(en), fr: flatten(fr) } as const;

/**
 * Portuguese chrome text that may legitimately show in another language: names, and text the
 * product keeps in Portuguese on purpose (catalogue headings quoted inside help text).
 */
// 'about.dev' is also the heading of a step in every activity's instructions (catalogue content, kept in Portuguese).
const PORTUGUESE_ALLOWED = new Set(['topBar.association', 'productName', 'about.dev']);

/**
 * Portuguese interface strings (whole values, long enough not to clash with catalogue text) that
 * have a different text in `locale`. If one of them is on the page, a label was not translated.
 */
function stopList(locale: 'en' | 'fr'): Array<[string, string]> {
  return Object.entries(catalogues.pt)
    .filter(([key, value]) => {
      if (PORTUGUESE_ALLOWED.has(key)) return false;
      if (value.length < 14 || /\{\w+\}/.test(value)) return false;
      return catalogues[locale][key] !== value;
    })
    .map(([key, value]) => [key, value.trim()]);
}

async function textOf(page: Page): Promise<string> {
  await page.waitForLoadState('networkidle');
  return (await page.locator('body').innerText()).replace(/\s+/g, ' ');
}

async function expectNoPortugueseChrome(page: Page, locale: 'en' | 'fr', where: string) {
  const text = await textOf(page);
  const found = stopList(locale)
    .filter(([, value]) => text.includes(value.replace(/\s+/g, ' ')))
    .map(([key, value]) => `${key} = "${value}"`);
  expect(found, `Portuguese chrome left on ${where} in ${locale}`).toEqual([]);
}

test.describe('Interface walk in English and French', () => {
  // The dev server compiles each page on first visit, so a walk over many pages needs room.
  test.setTimeout(240_000);

  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'The language walk runs on desktop Chromium only');
  });

  for (const locale of ['en', 'fr'] as const) {
    test(`public pages have no Portuguese chrome in ${locale}`, async ({ page, context, request }) => {
      await context.addCookies([{ name: 'kit-locale', value: locale, domain: 'localhost', path: '/' }]);
      const activityId = await firstActivityId(request);

      for (const path of ['/', '/home', '/activities', `/activities/${activityId}`, '/programs', '/programs/public', '/about', '/privacy', '/auth/signin', '/auth/error?error=AccessDenied']) {
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expectNoPortugueseChrome(page, locale, path);
      }
    });

    test(`signed-in program screens and the Orgo dialog have no Portuguese chrome in ${locale}`, async ({ page, context }) => {
      const login = await signInE2E(page.request, { name: 'Chefe Idiomas' });
      test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
      await context.addCookies([{ name: 'kit-locale', value: locale, domain: 'localhost', path: '/' }]);

      const created = await page.request.post('/api/programs', { data: { name: 'Programa idiomas', start_time: '09:00', is_public: false } });
      expect(created.ok()).toBeTruthy();
      const programId = ((await created.json()) as { program: { id: string } }).program.id;
      try {
        await page.request.post(`/api/programs/${programId}/entries`, {
          data: { entry_type: 'custom', custom_title: 'Pausa', custom_duration_minutes: 15 },
        });

        for (const path of ['/programs', `/programs/${programId}`, `/programs/${programId}/edit`, '/atividades/minhas', '/atividades/propor']) {
          await page.goto(path);
          await expectNoPortugueseChrome(page, locale, path);
        }
      } finally {
        await page.request.delete(`/api/programs/${programId}`);
        await signOutE2E(page.request);
      }
    });

    test(`admin pages have no Portuguese chrome in ${locale}`, async ({ page, context }) => {
      const login = await signInE2E(page.request, { name: 'Admin Idiomas', role: 'admin' });
      test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
      await context.addCookies([{ name: 'kit-locale', value: locale, domain: 'localhost', path: '/' }]);
      try {
        for (const path of ['/admin', '/admin/atividades', '/admin/atividades/nova', '/admin/utilizadores', '/admin/taxonomias', '/admin/sugestoes', '/admin/reportes', '/admin/utilizacao', '/admin/revisoes', '/admin/estatisticas/cobertura', '/admin/estatisticas/ranking', '/admin/notas-de-versao']) {
          await page.goto(path);
          // The release notes are content from docs/release-notes.md and stay in Portuguese; only the page's own chrome is checked.
          if (path === '/admin/notas-de-versao') await page.locator('ol').evaluate((list) => list.remove());
          await expectNoPortugueseChrome(page, locale, path);
        }
      } finally {
        await signOutE2E(page.request);
      }
    });
  }

  test('fails when a Portuguese label is reintroduced (the stop-list sees Portuguese chrome)', async ({ page }) => {
    await page.goto('/about');
    const portuguese = (await textOf(page)) + ' ' + catalogues.pt['home.featuresTitle'];
    const found = stopList('en').filter(([, value]) => portuguese.includes(value));
    expect(found.length).toBeGreaterThan(0);
  });
});
