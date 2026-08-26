import { expect, test } from '@playwright/test';

const inviteCode = process.env.E2E_INVITE_CODE;

test.describe('guest classroom invite', () => {
  test.skip(!inviteCode, 'Set E2E_INVITE_CODE to a current invite code');

  test('validates the invite and reaches the guest classroom lobby', async ({ page }) => {
    await page.goto(`/join/${inviteCode}`);

    await expect(page.getByRole('heading', { name: "You've been invited!" })).toBeVisible();
    await page.getByLabel('Full name').fill(`E2E Guest ${Date.now()}`);
    await page.getByRole('button', { name: 'Join Session' }).click();

    await expect(page).toHaveURL(/\/live\/guest\/[0-9a-f-]+$/);
    await expect(page.getByRole('heading', { name: /Join Live Classroom|.+/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Join Session' })).toBeVisible();
  });
});