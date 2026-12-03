import { expect, test } from '@playwright/test';
import { skipIntroScreens } from './helpers';

test('ekran dołączania pokazuje logo szkoły i podpis Erasmus+', async ({ page }) => {
  await skipIntroScreens(page);
  await page.goto('/');

  const logo = page.getByRole('img', {
    name: 'Logo szkoły partnerskiej w programie Erasmus+',
  });
  await expect(logo).toBeVisible();
  await expect(
    page.getByText('Wykonano w ramach projektu Erasmus+.'),
  ).toBeVisible();
  expect(await logo.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
