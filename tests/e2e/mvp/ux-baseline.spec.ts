import { expect, test } from '@playwright/test';
import { formatAndFocus } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

/** Home cards and the missing-image layout, with every non-MVP feature off. */
test.describe('MVP home', () => {
  test('every card leads somewhere and none describes a feature that is switched off', async ({ page }) => {
    await page.goto('/home');
    await expect(page.getByRole('heading', { name: 'Tudo o que precisas para ser um Dirigente melhor' })).toBeVisible();
    await expect(page.getByText('Colaboração', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Partilha programas com outros Dirigentes')).toHaveCount(0);

    const programs = page.getByRole('link', { name: /^Programas Cria e organiza programas/ });
    await expect(programs).toBeVisible();
    await programs.click();
    await expect(page).toHaveURL(/\/programs/);

    await page.goto('/home');
    await page.getByRole('link', { name: /^Atividades Encontra atividades/ }).click();
    await expect(page).toHaveURL(/\/activities$/);

    await page.goto('/home');
    await page.getByRole('link', { name: /^Recursos Acede a materiais/ }).click();
    await expect(page).toHaveURL(/\/activities$/);
  });
});

test.describe('Activity without an image on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the title and "Adicionar ao programa" are on the first screen', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Admin Sem Imagem', role: 'admin' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      const refs = await formatAndFocus(page.request);
      const name = `E2E sem imagem ${crypto.randomUUID().slice(0, 8)}`;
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
      const { activity } = (await created.json()) as { activity: { id: string } };

      await page.goto(`/activities/${activity.id}`);
      const heading = page.getByRole('heading', { level: 1, name });
      await expect(heading).toBeVisible();
      const add = page.getByRole('button', { name: 'Adicionar ao programa' });
      await expect(add).toBeVisible();
      const box = await add.boundingBox();
      expect((box?.y ?? 9999) + (box?.height ?? 0)).toBeLessThanOrEqual(844);

      // The placeholder itself takes no more than 96 px.
      const placeholder = page.getByText('Sem imagem').locator('xpath=ancestor::div[contains(@class,"bg-muted")][1]');
      const placeholderBox = await placeholder.boundingBox();
      expect(placeholderBox?.height ?? 0).toBeLessThanOrEqual(96);
    } finally {
      await signOutE2E(page.request);
    }
  });
});
