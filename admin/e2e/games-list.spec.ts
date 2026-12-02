import { expect, test } from '@playwright/test';

test('lista gier ładuje się z API', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Lista gier', level: 1 }),
  ).toBeVisible();
  await expect(page.getByLabel('Tytuł')).toBeVisible();
  const logo = page.getByRole('img', {
    name: 'Logo Zespołu Szkół Zawodowych im. Marii Skłodowskiej-Curie w Płocku',
  });
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
