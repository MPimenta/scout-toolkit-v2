import { expect, test, type Page } from '@playwright/test';

const HEADINGS = {
  pt: 'Atividades',
  en: 'Activities',
  fr: 'Activités',
} as const;
const NAMES = { pt: 'Português', en: 'English', fr: 'Français' } as const;
const TRIGGER = {
  pt: 'Idioma: Português',
  en: 'Language: English',
  fr: 'Langue: Français',
} as const;

async function chooseFromHeader(
  page: Page,
  from: keyof typeof NAMES,
  to: keyof typeof NAMES
) {
  await page.getByRole('button', { name: TRIGGER[from] }).click();
  await page.getByRole('menuitemradio', { name: NAMES[to] }).click();
}

test.describe('Language menu', () => {
  test('switches PT to EN to FR to PT on /activities without a locale prefix, and keeps the choice after a reload', async ({
    page,
  }) => {
    await page.goto('/activities');
    await expect(page).toHaveURL(/\/activities$/);
    await expect(
      page.getByRole('heading', { name: HEADINGS.pt })
    ).toBeVisible();
    await expect(
      page.getByText(
        'Explora centenas de atividades para todas as idades e objetivos educativos.'
      )
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt');

    await chooseFromHeader(page, 'pt', 'en');
    await expect(page).toHaveURL(/\/activities$/);
    await expect(
      page.getByRole('heading', { name: HEADINGS.en })
    ).toBeVisible();
    await expect(
      page.getByText(
        'Browse hundreds of activities for every age and educational objective.'
      )
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await chooseFromHeader(page, 'en', 'fr');
    await expect(
      page.getByRole('heading', { name: HEADINGS.fr })
    ).toBeVisible();
    await expect(
      page.getByText(
        'Parcourez des centaines d’activités pour tous les âges et tous les objectifs éducatifs.'
      )
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');

    await page.reload();
    await expect(
      page.getByRole('heading', { name: HEADINGS.fr })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: TRIGGER.fr })).toBeVisible();

    await chooseFromHeader(page, 'fr', 'pt');
    await expect(
      page.getByRole('heading', { name: HEADINGS.pt })
    ).toBeVisible();
  });

  test('is also in the mobile menu', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'Mobile Chrome',
      'the mobile menu only exists on a phone'
    );
    await page.goto('/activities');
    await page.getByRole('button', { name: 'Abrir menu' }).click();
    const group = page
      .getByRole('dialog')
      .getByRole('group', { name: 'Idioma' });
    await group.getByRole('button', { name: 'English' }).click();
    await expect(
      page.getByRole('dialog').getByRole('group', { name: 'Language' })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(
      page.getByRole('heading', { name: HEADINGS.en })
    ).toBeVisible();
  });

  test('is on the sign-in page, which has no header', async ({ page }) => {
    await page.goto('/auth/signin');
    await expect(page.getByRole('button', { name: TRIGGER.pt })).toBeVisible();
    await chooseFromHeader(page, 'pt', 'fr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.getByRole('button', { name: TRIGGER.fr })).toBeVisible();
  });
});
