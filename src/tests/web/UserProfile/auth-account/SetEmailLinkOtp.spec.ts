import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Account settings - link email with OTP', () => {
  const account = AccountCredentials.account5;
  const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ page }) => {
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, account);
    await AuthHelper.prepareBeforeTest(page, friendsUrl, auth);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('request email-link OTP, show six code fields, and cancel without changing the account', async ({
    page,
  }) => {
    const profile = new ProfilePage(page);
    await profile.openUserSettingProfile();
    await profile.openAccountTab();

    const setEmail = page.locator('[data-e2e="user_setting-account-set_email"]');
    if ((await setEmail.count()) === 0) {
      test.skip(
        true,
        'This scenario needs a dedicated account without a linked email and access to its OTP inbox; account5 signs in with an email already linked.'
      );
    }
    await expect(setEmail).toBeVisible({ timeout: 8000 });
    await setEmail.click();

    const [localPart, domain] = account.email.split('@');
    const emailToLink = `${localPart}+e2e${Date.now().toString(36)}@${domain}`;
    const emailInput = page.locator('#new-email');
    await expect(emailInput).toBeVisible({ timeout: 5000 });
    await emailInput.fill(emailToLink);
    await page.getByRole('button', { name: /Send/i }).click();

    await expect(page.getByText(/Fill OTP|Enter the OTP|Nhập OTP|Nhập mã OTP/i)).toBeVisible({
      timeout: 20000,
    });
    await expect(page.locator('input[id^="otp-"]')).toHaveCount(6);
    await expect(page.getByRole('button', { name: /Cancel/i })).toBeVisible();
    await page.getByRole('button', { name: /Cancel/i }).click();
    await expect(page.locator('input[id^="otp-"]')).toHaveCount(0);
    await expect(setEmail).toBeVisible();
  });
});
