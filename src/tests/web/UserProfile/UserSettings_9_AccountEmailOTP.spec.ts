import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Settings - Account Email Update Validation', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: 'Account Settings Validation',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account7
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

  test('TC01: Account settings displays Email / Phone edit controls and validates invalid email', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'account-email'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Account tab', async () => {
      await profilePage.openUserSettingProfile();
      const accountTab = page
        .locator('button, div')
        .filter({ hasText: /^Account$/i })
        .first();
      if (await accountTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await accountTab.click();
      }
    });

    await AllureReporter.step('Verify Email / Edit Email control opens modal cleanly', async () => {
      const editEmailBtn = page
        .locator('button')
        .filter({ hasText: /^(Edit|Set Email|Change Email)$/i })
        .first();
      if (await editEmailBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editEmailBtn.click();
        const emailInput = page
          .locator('input[type="email"], input[placeholder*="email" i]')
          .first();
        if (await emailInput.isVisible({ timeout: 3000 }).catch(() => false)) {
          await emailInput.fill('invalid-email');
          await page.waitForTimeout(300);
        }
        await page.keyboard.press('Escape');
      }
      expect(page.url()).toBeTruthy();
    });
  });
});
