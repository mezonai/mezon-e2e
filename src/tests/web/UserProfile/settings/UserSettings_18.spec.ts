import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Settings - Language Switching & Logged-in Devices', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: 'User Settings - Language & Devices',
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

  test('TC01: User can switch language to Vietnamese and restore back to English', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'language'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Language tab', async () => {
      await profilePage.openUserSettingProfile();
      const langTab = page
        .locator('button, div')
        .filter({ hasText: /^(Language|Ngôn ngữ)$/i })
        .first();
      await expect(langTab).toBeVisible({ timeout: 5000 });
      await langTab.click();
    });

    await AllureReporter.step('Switch to Tiếng Việt and verify UI updates', async () => {
      const viOption = page
        .locator('div, button, label')
        .filter({ hasText: /Tiếng Việt/i })
        .last();
      await expect(viOption).toBeVisible({ timeout: 5000 });
      await viOption.click();
      await expect(page.getByText(/Ngôn ngữ/i).first()).toBeVisible({ timeout: 5000 });
    });

    await AllureReporter.step('Restore language back to English', async () => {
      const enOption = page
        .locator('div, button, label')
        .filter({ hasText: /English/i })
        .last();
      await expect(enOption).toBeVisible({ timeout: 5000 });
      await enOption.click();
      await expect(page.getByText(/Language/i).first()).toBeVisible({ timeout: 5000 });
    });
  });

  test('TC02: User can open Devices tab and view logged-in devices list', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'devices'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Devices tab', async () => {
      await profilePage.openUserSettingProfile();
      const devicesTab = page
        .locator('button, div')
        .filter({ hasText: /^(Devices|Thiết bị)$/i })
        .first();
      await expect(devicesTab).toBeVisible({ timeout: 5000 });
      await devicesTab.click();
    });

    await AllureReporter.step('Verify Devices section renders without error', async () => {
      const devicesHeading = page
        .locator('h1, h2, h3, p, div')
        .filter({ hasText: /Devices|Current Device|Other Devices|No devices/i })
        .first();
      await expect(devicesHeading).toBeVisible({ timeout: 8000 });
    });
  });
});
