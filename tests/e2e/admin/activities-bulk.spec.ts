import { expect, test } from '@playwright/test';
import { formatAndFocus } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

/** Bulk actions, duplicate and the delete confirmation on the admin list. */
test.describe('Admin activities: bulk actions', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Admin E2E runs on desktop Chromium only');
  });

  test('selects, unpublishes, duplicates and deletes with a confirmation', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Admin Em Massa', role: 'admin' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    const tag = crypto.randomUUID().slice(0, 8);
    try {
      const refs = await formatAndFocus(page.request);
      const base = {
        description: 'Descrição E2E',
        materials: 'Nada',
        approximate_duration_minutes: 20,
        group_sizes: ['small'],
        effort_level: 'low',
        locations: ['outside'],
        age_groups: ['scouts'],
        ...refs,
      };
      const names = [`E2E massa A ${tag}`, `E2E massa B ${tag}`];
      for (const name of names) {
        expect((await page.request.post('/api/admin/activities', { data: { ...base, name } })).status()).toBe(201);
      }

      await page.goto('/admin/atividades');
      await page.getByLabel('Pesquisar por nome ou código').fill(`E2E massa`);
      await page.getByLabel('Pesquisar por nome ou código').fill(`massa A ${tag}`);
      await expect(page.getByRole('link', { name: names[0]! })).toBeVisible();
      await page.getByLabel('Pesquisar por nome ou código').fill(`massa`);
      await expect(page.getByRole('link', { name: names[1]! })).toBeVisible();

      // Both are listed, with what they lack (no image, no objectives, no risk analysis).
      await expect(page.getByText(/Falta: .*Imagem/).first()).toBeVisible();

      await page.getByLabel(`Selecionar ${names[0]}`).check();
      await page.getByLabel(`Selecionar ${names[1]}`).check();
      await expect(page.getByText('2 selecionadas')).toBeVisible();
      await page.getByRole('button', { name: 'Despublicar', exact: true }).first().click();
      await expect(page.getByText('2 atividades alteradas.')).toBeVisible();
      await page.getByRole('button', { name: 'Pendentes' }).click();
      await expect(page.getByRole('link', { name: names[0]! })).toBeVisible();

      // Duplicate the first one: the copy is pending and named after it.
      await page.getByRole('listitem').filter({ hasText: names[0]! }).getByRole('button', { name: 'Duplicar' }).click();
      await expect(page.getByText(`Cópia criada (por aprovar): ${names[0]} (cópia)`)).toBeVisible();
      await expect(page.getByRole('link', { name: `${names[0]} (cópia)` })).toBeVisible();

      // Delete one, with the confirmation that shows what depends on it.
      await page.getByRole('listitem').filter({ hasText: `${names[0]} (cópia)` }).getByRole('button', { name: 'Apagar' }).click();
      const dialog = page.getByRole('alertdialog');
      await expect(dialog).toContainText(`Apagar ${names[0]} (cópia)?`);
      await expect(dialog).toContainText('Programas: 0');
      await dialog.getByRole('button', { name: 'Cancelar' }).click();
      await expect(page.getByRole('link', { name: `${names[0]} (cópia)` })).toBeVisible();

      await page.getByRole('listitem').filter({ hasText: `${names[0]} (cópia)` }).getByRole('button', { name: 'Apagar' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Apagar' }).click();
      await expect(page.getByText('1 atividades alteradas.')).toBeVisible();
      await expect(page.getByRole('link', { name: `${names[0]} (cópia)` })).toHaveCount(0);

      // Clean up what is left.
      await page.getByLabel('Selecionar todas desta página').check();
      await page.getByRole('button', { name: 'Apagar', exact: true }).first().click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Apagar' }).click();
      await expect(page.getByText(/atividades alteradas\./)).toBeVisible();
    } finally {
      await signOutE2E(page.request);
    }
  });
});
