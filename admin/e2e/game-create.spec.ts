import { expect, test } from '@playwright/test';

test('tworzenie gry otwiera kreator', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Tytuł').fill('Gra E2E');
  await page.getByLabel('Opis').fill('Test Playwright');
  await page.getByRole('button', { name: 'Utwórz i otwórz kreator' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Utwórz i otwórz kreator' }).click();
  await expect(page.getByRole('heading', { name: 'Kreator gry', level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+\/editor$/);
});