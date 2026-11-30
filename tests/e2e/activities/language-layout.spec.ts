import { expect, test, type Page } from '@playwright/test';
import { firstActivityId } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

/** French by default; `LAYOUT_LOCALE=pt` gives the Portuguese baseline when a French failure needs comparing. */
const LOCALE = process.env['LAYOUT_LOCALE'] === 'pt' ? 'pt' : 'fr';

/** Elements that stick out past the right edge of the viewport (a sign of overflow or a cut-off button). */
async function overflowingElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
      // Decorative brand shapes are drawn past the edge on purpose and clipped.
      if (el instanceof SVGElement) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Skip anything inside a horizontally scrollable region (tables, carousels).
      let scroller: HTMLElement | null = el.parentElement;
      let inScroller = false;
      while (scroller && scroller !== document.body) {
        const overflowX = getComputedStyle(scroller).overflowX;
        if (overflowX === 'auto' || overflowX === 'scroll') {
          inScroller = true;
          break;
        }
        scroller = scroller.parentElement;
      }
      if (inScroller) continue;
      if (rect.right > width + 1 && (el.matches('button, a, input, select, label, h1, h2, h3, p') || el.children.length === 0)) {
        out.push(el.tagName.toLowerCase() + ' "' + (el.textContent ?? '').trim().slice(0, 40) + '" right=' + Math.round(rect.right) + ' > ' + width);
      }
    }
    return out.slice(0, 10);
  });
}

/** The widest elements, to name the cause when a page scrolls sideways. */
async function widest(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return Array.from(document.body.querySelectorAll<HTMLElement>('*'))
      .map((el) => ({ el, right: el.getBoundingClientRect().right }))
      .filter((item) => item.right > width + 1)
      .sort((a, b) => b.right - a.right)
      .slice(0, 5)
      .map(({ el, right }) => el.tagName.toLowerCase() + '.' + String(el.getAttribute('class') ?? '').slice(0, 60) + ' in ' + (() => { const path: string[] = []; for (let p = el.parentElement; p && path.length < 5; p = p.parentElement) path.push(p.tagName.toLowerCase() + (p.id ? '#' + p.id : '')); return path.join('<'); })() + ' right=' + Math.round(right));
  });
}

async function expectFits(page: Page, where: string) {
  await page.waitForLoadState('networkidle');
  // Let sheets and dialogs finish sliding in before measuring.
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))));
  const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const culprits = pageOverflow > 1 ? (await widest(page)).join('; ') : '';
  expect(pageOverflow, `${where}: the page scrolls sideways (${culprits})`).toBeLessThanOrEqual(1);
  expect(await overflowingElements(page), `${where}: elements past the right edge`).toEqual([]);
}

for (const width of [360, 768]) {
  test.describe(`Layout in ${LOCALE} at ${width}px`, () => {
    test.setTimeout(420_000);
    test.use({ viewport: { width, height: 900 }, actionTimeout: 20_000 });

    test.beforeEach(({}, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium', 'The layout check runs once, on desktop Chromium with a set viewport');
    });

    test('catalogue, activity, about and sign-in fit', async ({ page, context, request }) => {
      await context.addCookies([{ name: 'kit-locale', value: LOCALE, domain: 'localhost', path: '/' }]);
      const activityId = await firstActivityId(request);
      for (const path of ['/home', '/activities', `/activities/${activityId}`, '/about', '/privacy', '/programs', '/auth/signin']) {
        await page.goto(path);
        await expectFits(page, `${path} at ${width}px`);
      }
    });

    test('admin home, activities and the review queue fit', async ({ page, context }) => {
      const login = await signInE2E(page.request, { name: 'Admin Layout', role: 'admin' });
      test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
      await context.addCookies([{ name: 'kit-locale', value: LOCALE, domain: 'localhost', path: '/' }]);
      try {
        for (const path of ['/admin', '/admin/atividades', '/admin/revisoes', '/admin/estatisticas/cobertura', '/admin/estatisticas/ranking', '/admin/notas-de-versao']) {
          await page.goto(path);
          await expectFits(page, `${path} at ${width}px`);
        }
      } finally {
        await signOutE2E(page.request);
      }
    });

    test('language menu, mobile menu and the programme dialogs fit', async ({ page, context }) => {
      const login = await signInE2E(page.request, { name: 'Chefe Layout' });
      test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
      await context.addCookies([{ name: 'kit-locale', value: LOCALE, domain: 'localhost', path: '/' }]);
      const created = await page.request.post('/api/programs', { data: { name: 'Programme de mise en page', start_time: '09:00', is_public: false } });
      const programId = ((await created.json()) as { program: { id: string } }).program.id;
      const names =
        LOCALE === 'fr'
          ? { language: /^Langue/, openMenu: 'Ouvrir le menu', close: 'Fermer', custom: 'Ajouter un bloc personnalisé', more: 'Plus d’actions', edit: 'Modifier' }
          : { language: /^Idioma/, openMenu: 'Abrir menu', close: 'Fechar', custom: 'Adicionar bloco personalizado', more: 'Mais ações', edit: 'Editar' };
      try {
        await page.goto('/activities');
        await page.getByRole('button', { name: names.language }).click();
        await expect(page.getByRole('menuitemradio').first()).toBeVisible();
        await expectFits(page, `language menu at ${width}px`);
        await page.keyboard.press('Escape');

        if (width < 768) {
          await page.getByRole('button', { name: names.openMenu }).click();
          await expect(page.getByRole('dialog')).toBeVisible();
          await expectFits(page, `mobile menu at ${width}px`);
          await page.getByRole('button', { name: names.close }).first().click();
        }

        await page.goto(`/programs/${programId}`);
        await expectFits(page, `programme page at ${width}px`);

        await page.getByRole('button', { name: names.custom }).first().click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await expectFits(page, `custom block dialog at ${width}px`);
        await page.keyboard.press('Escape');

        await page.getByRole('button', { name: names.more }).first().click();
        await page.getByRole('menuitem', { name: names.edit }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await expectFits(page, `edit programme dialog at ${width}px`);
      } finally {
        await page.request.delete(`/api/programs/${programId}`);
        await signOutE2E(page.request);
      }
    });
  });
}
