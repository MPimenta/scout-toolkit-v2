import { expect, test } from '@playwright/test';
import { formatAndFocus } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

/** The admin list: search, status filter, pages, and the dashboard count that opens the pending list. */
for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test.describe(`Admin activity list at ${viewport.width}px`, () => {
    test.use({ viewport });

    test.beforeEach(({}, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium', 'Admin E2E runs on desktop Chromium only');
    });

    test('searches, filters by status and links from the dashboard', async ({ page }) => {
      const login = await signInE2E(page.request, { name: 'Admin Lista', role: 'admin' });
      test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
      const name = `E2E lista ${crypto.randomUUID().slice(0, 8)}`;
      try {
        const refs = await formatAndFocus(page.request);
        const created = await page.request.post('/api/admin/activities', {
          data: {
            name,
            description: 'Descrição E2E',
            materials: 'Nada',
            approximate_duration_minutes: 20,
            group_sizes: ['small'],
            effort_level: 'low',
            locations: ['outside'],
            age_groups: ['scouts'],
            ...refs,
          },
        });
        expect(created.status()).toBe(201);

        await page.goto('/admin/atividades');
        await page.getByLabel('Pesquisar por nome ou código').fill(name);
        await expect(page.getByRole('link', { name })).toBeVisible();
        await expect(page.getByRole('status').filter({ hasText: '1–1 de 1' })).toBeVisible();
        await expect(page.getByText('Publicada', { exact: true })).toBeVisible();

        await page.getByRole('button', { name: 'Pendentes' }).click();
        await expect(page.getByText('Nenhuma atividade encontrada.')).toBeVisible();
        await page.getByRole('button', { name: 'Publicadas' }).click();
        await expect(page.getByRole('link', { name })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Publicadas' })).toHaveAttribute('aria-pressed', 'true');

        // On a phone the controls are at least 44 px high and nothing scrolls sideways.
        if (viewport.width < 768) {
          for (const button of [page.getByRole('button', { name: 'Pendentes' }), page.getByRole('button', { name: 'Despublicar' }).first()]) {
            const box = await button.boundingBox();
            expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
          }
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(overflow).toBeLessThanOrEqual(1);
        }

        await page.goto('/admin');
        await page.getByRole('link', { name: /Atividades pendentes/ }).click();
        await expect(page).toHaveURL(/\/admin\/atividades\?status=pending/);
        await expect(page.getByRole('button', { name: 'Pendentes' })).toHaveAttribute('aria-pressed', 'true');
      } finally {
        await signOutE2E(page.request);
      }
    });

    test('pages through the full catalogue', async ({ page }) => {
      const login = await signInE2E(page.request, { name: 'Admin Páginas', role: 'admin' });
      test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
      try {
        await page.goto('/admin/atividades');
        const range = page.getByRole('status').filter({ hasText: /de \d+/ });
        await expect(range).toBeVisible();
        const text = (await range.textContent()) ?? '';
        const total = Number(text.match(/de (\d+)/)?.[1] ?? '0');
        test.skip(total <= 50, 'The e2e database has a single page of activities');
        await expect(range).toContainText('1–50');
        await page.getByRole('button', { name: 'Próxima' }).click();
        await expect(range).toContainText('51–');
        await page.getByRole('button', { name: 'Anterior' }).click();
        await expect(range).toContainText('1–50');
      } finally {
        await signOutE2E(page.request);
      }
    });
  });
}
