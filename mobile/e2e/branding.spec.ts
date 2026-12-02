import { expect, test } from '@playwright/test';

test('ekran dołączania pokazuje logo szkoły i podpis Erasmus+', async ({ page }) => {
  await page.goto('/');

  const logo = page.getByRole('img', {
    name: 'Logo szkoły partnerskiej w programie Erasmus+',
  });
  await expect(logo).toBeVisible();
  await expect(
    page.getByText('Projekt realizowany w ramach programu Erasmus+.'),
  ).toBeVisible();
  expect(await logo.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
