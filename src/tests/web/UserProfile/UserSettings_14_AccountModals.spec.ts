import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Settings - My Account Modals (Set Password & Set Phone Number)', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: 'User Settings - Account Modals',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account6
    );
    await AuthHelper.prepareBeforeTest(
      page,
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
      credentials
    );
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Open Set Password and Set Phone Number modals in My Account and dismiss cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'account-modals'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> My Account', async () => {
      await profilePage.openUserSettingProfile();
      await expect(page.getByRole('heading', { name: /My Account/i })).toBeVisible({
        timeout: 5000,
      });
    });

    await AllureReporter.step('Open and close Set Password modal', async () => {
      const setPasswordBtn = page.getByText(/^Set Password$/i).first();
      await expect(setPasswordBtn).toBeVisible({ timeout: 5000 });
      await setPasswordBtn.click();

      const passwordInput = page.locator('input[type="password"]').first();
      await expect(passwordInput).toBeVisible({ timeout: 5000 });

      const cancelBtn = page.getByRole('button', { name: /^Cancel$/i }).first();
      if (await cancelBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await cancelBtn.click();
      } else {
        await page.keyboard.press('Escape');
      }
      await expect(passwordInput).toBeHidden({ timeout: 5000 });
    });

    await AllureReporter.step('Open and close Set Phone Number modal', async () => {
      const setPhoneBtn = page.getByText(/^Set Phone Number$/i).first();
      if (!(await setPhoneBtn.isVisible({ timeout: 1500 }).catch(() => false))) {
        await profilePage.openUserSettingProfile();
      }
      await expect(setPhoneBtn).toBeVisible({ timeout: 5000 });
      await setPhoneBtn.click();

      const phoneInput = page.locator('input#phone');
      await expect(phoneInput).toBeVisible({ timeout: 5000 });

      const cancelBtn = page.getByRole('button', { name: /^Cancel$/i }).first();
      if (await cancelBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await cancelBtn.click();
      } else {
        await page.keyboard.press('Escape');
      }
      await expect(phoneInput).toBeHidden({ timeout: 5000 });
    });
  });
});
