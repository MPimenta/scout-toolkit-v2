import { expect, test } from '@playwright/test';
import { signInE2E, signOutE2E } from '../helpers/session';

test.describe('Statistics area', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Admin E2E runs on desktop Chromium only');
  });

  test('a member cannot open coverage or ranking', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Chefe Sem Estatísticas' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      await page.goto('/admin/estatisticas/cobertura');
      await expect(page.getByRole('heading', { name: 'Acesso recusado' })).toBeVisible();
      expect((await page.request.get('/api/admin/coverage')).status()).toBe(403);
      expect((await page.request.get('/api/admin/ranking')).status()).toBe(403);
    } finally {
      await signOutE2E(page.request);
    }
  });

  test('coverage: totals, a division filter, gaps only, and the Excel export', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Admin Cobertura', role: 'admin' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      await page.goto('/admin/estatisticas');
      await expect(page).toHaveURL(/\/admin\/estatisticas\/cobertura/);
      await expect(page.getByRole('heading', { level: 1, name: 'Cobertura do catálogo' })).toBeVisible();

      const totals = page.getByRole('status').filter({ hasText: /objetivos por divisão têm atividades/ });
      await expect(totals).toBeVisible();
      const all = (await totals.textContent()) ?? '';
      const allPairs = Number(all.match(/de (\d+) objetivos/)?.[1] ?? '0');
      expect(allPairs).toBeGreaterThan(0);

      await page.getByLabel('Divisão').selectOption('scouts');
      await expect(totals).not.toHaveText(all);
      const scoutsPairs = Number(((await totals.textContent()) ?? '').match(/de (\d+) objetivos/)?.[1] ?? '0');
      expect(scoutsPairs).toBeGreaterThan(0);
      expect(scoutsPairs).toBeLessThan(allPairs);

      await page.getByLabel('Só objetivos sem atividades').check();
      await expect(page.getByRole('heading', { level: 2, name: 'Desafios' })).toBeVisible();

      const href = await page.getByRole('link', { name: 'Exportar para Excel' }).getAttribute('href');
      expect(href).toContain('division=scouts');
      const file = await page.request.get(href!);
      expect(file.status()).toBe(200);
      expect(file.headers()['content-type']).toContain('spreadsheetml');
    } finally {
      await signOutE2E(page.request);
    }
  });

  test('ranking: filters change the request and the lists show names and counts', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Admin Ranking', role: 'admin' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      await page.goto('/admin/estatisticas/ranking');
      await expect(page.getByRole('heading', { level: 1, name: 'Atividades mais e menos usadas' })).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: 'Menos usadas' })).toBeVisible();
      const request = page.waitForRequest((r) => r.url().includes('/api/admin/ranking') && r.url().includes('period=30d'));
      await page.getByLabel('Período').selectOption('30d');
      await request;
      await expect(page.getByText('Cada atividade conta uma vez por programa')).toBeVisible();
      // Tabs move between the views.
      await page.getByRole('link', { name: 'Cobertura' }).click();
      await expect(page).toHaveURL(/cobertura/);
    } finally {
      await signOutE2E(page.request);
    }
  });
});
