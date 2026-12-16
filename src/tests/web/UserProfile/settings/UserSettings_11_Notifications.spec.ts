import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Settings - Notifications Hide Content Switch', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: 'User Settings - Notifications',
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

  test('TC01: Toggle Hide Notification Content switch updates localStorage and UI description', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'notifications'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Notifications tab', async () => {
      await profilePage.openUserSettingProfile();
      const notifTab = page
        .locator('button, div')
        .filter({ hasText: /^(Notifications|Thông báo)$/i })
        .first();
      await expect(notifTab).toBeVisible({ timeout: 5000 });
      await notifTab.click();
    });

    await AllureReporter.step('Toggle notification switch on and off', async () => {
      const switchLabel = page
        .locator(generateE2eSelector('user_setting.notification.switch'))
        .first();
      await expect(switchLabel).toBeVisible({ timeout: 5000 });
      const checkbox = switchLabel.locator('input[type="checkbox"]');
      const initialChecked = await checkbox.isChecked();

      await switchLabel.click();
      await expect(checkbox).toBeChecked({ checked: !initialChecked });
      const storedAfterFirst = await page.evaluate(() =>
        localStorage.getItem('hideNotificationContent')
      );
      expect(storedAfterFirst).toBe((!initialChecked).toString());

      await switchLabel.click();
      await expect(checkbox).toBeChecked({ checked: initialChecked });
      const storedAfterRestore = await page.evaluate(() =>
        localStorage.getItem('hideNotificationContent')
      );
      expect(storedAfterRestore).toBe(initialChecked.toString());
    });
  });
});
