import { expect, test } from '@playwright/test';
import { signInE2E, signOutE2E } from '../helpers/session';

test.describe('Release notes page', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Admin E2E runs on desktop Chromium only');
  });

  test('an admin reads the releases newest first, with the status in words', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Admin Notas', role: 'admin' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      await page.goto('/admin');
      await page.getByRole('link', { name: 'Notas de versão' }).click();
      await expect(page).toHaveURL(/\/admin\/notas-de-versao/);
      await expect(page.getByRole('heading', { level: 1, name: 'Notas de versão' })).toBeVisible();
      const versions = page.getByRole('list', { name: 'Versões' }).getByRole('heading', { level: 2 });
      await expect(versions.first()).toHaveText('2026.12');
      await expect(page.getByText('Planeada', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('Lançada', { exact: true }).first()).toBeVisible();
      await expect(page.getByRole('heading', { level: 3, name: 'Novo' }).first()).toBeVisible();
    } finally {
      await signOutE2E(page.request);
    }
  });

  test('a member does not get the page or its content', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Chefe Sem Notas' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      await page.goto('/admin/notas-de-versao');
      await expect(page.getByRole('heading', { name: 'Acesso recusado' })).toBeVisible();
      await expect(page.getByText('catalogue-translations')).toHaveCount(0);
    } finally {
      await signOutE2E(page.request);
    }
  });
});
