import type { Page } from '@playwright/test';

/** Pomija onboardingu join i play (AsyncStorage → localStorage w web). */
export async function skipIntroScreens(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('join_onboarding_seen', '1');
    localStorage.setItem('play_onboarding_seen', '1');
  });
}

export async function fillJoinForm(
  page: Page,
  joinCode: string,
  teamName: string,
): Promise<void> {
  await page.getByRole('textbox', { name: 'Kod' }).fill(joinCode);
  await page.getByRole('textbox', { name: 'Nazwa drużyny' }).fill(teamName);
  await page.getByRole('button', { name: 'Dołącz', exact: true }).click();
}