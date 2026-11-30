import { expect, test } from '@playwright/test';
import { formatAndFocus } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

/** Own focuses: listed with their use, renamed, and deleted after moving their activities. Sheet values stay read-only. */
test.describe('Admin taxonomies: formats and focuses', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Admin E2E runs on desktop Chromium only');
  });

  test('moves the activities of an own focus to another focus and deletes it', async ({ page }) => {
    test.setTimeout(90_000);
    const login = await signInE2E(page.request, { name: 'Admin Valores', role: 'admin' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    const tag = crypto.randomUUID().slice(0, 8);
    const focusName = `Foco próprio ${tag}`;
    try {
      const refs = await formatAndFocus(page.request);
      const created = await page.request.post('/api/admin/taxonomies/activity-focuses', { data: { name: focusName, description: 'Criado no teste' } });
      expect(created.status()).toBe(201);
      const own = ((await created.json()) as { item: { id: string } }).item;
      const activity = await page.request.post('/api/admin/activities', {
        data: {
          name: `E2E valores ${tag}`,
          description: 'Descrição E2E',
          materials: 'Nada',
          approximate_duration_minutes: 20,
          group_sizes: ['small'],
          effort_level: 'low',
          locations: ['outside'],
          age_groups: ['scouts'],
          ...refs,
          focus_id: own.id,
        },
      });
      expect(activity.status()).toBe(201);
      const activityId = ((await activity.json()) as { activity: { id: string } }).activity.id;

      await page.goto('/admin/taxonomias');
      await page.getByRole('button', { name: 'Focos' }).click();
      const row = page.getByRole('listitem').filter({ hasText: focusName });
      await expect(row).toContainText('1 atividades');
      await expect(row).toContainText('Próprio');

      // A value from the reference sheet is read-only: no rename and no delete.
      const sheet = page.getByRole('listitem').filter({ hasText: 'Cooperação' }).first();
      await expect(sheet).toContainText('só leitura');
      await expect(sheet.getByRole('button', { name: 'Eliminar' })).toHaveCount(0);

      await row.getByRole('button', { name: 'Renomear' }).click();
      await page.getByLabel('Nome').last().fill(`${focusName} renomeado`);
      await page.getByRole('button', { name: 'Guardar' }).click();
      await expect(page.getByText('Valor guardado.')).toBeVisible();

      await page.getByRole('listitem').filter({ hasText: `${focusName} renomeado` }).getByRole('button', { name: 'Eliminar' }).click();
      const dialog = page.getByRole('alertdialog');
      await expect(dialog).toContainText('1 atividades usam este valor');
      const confirm = dialog.getByRole('button', { name: /Mover 1 atividades e apagar/ });
      await expect(confirm).toBeDisabled();
      await dialog.getByLabel('Passar as atividades para').selectOption({ label: 'Cooperação' });
      await confirm.click();
      await expect(page.getByText('Valor apagado (1 atividades movidas).')).toBeVisible();
      await expect(page.getByRole('listitem').filter({ hasText: focusName })).toHaveCount(0);

      const moved = (await (await page.request.get(`/api/activities/${activityId}`)).json()) as { focus?: { name: string } };
      expect(moved.focus?.name ?? '').toBe('Cooperação');
      await page.request.delete(`/api/admin/activities/${activityId}`);
    } finally {
      await signOutE2E(page.request);
    }
  });
});
