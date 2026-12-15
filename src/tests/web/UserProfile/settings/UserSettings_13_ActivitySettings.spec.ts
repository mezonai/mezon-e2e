import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Settings - Activity Tracking Switch', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: 'User Settings - Activity',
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

  test('TC01: Toggle Activity Tracking switch in User Settings and restore original state', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'activity'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Activity tab', async () => {
      await profilePage.openUserSettingProfile();
      const activityTab = page
        .locator('button, div')
        .filter({ hasText: /^Activity$/i })
        .first();
      await expect(activityTab).toBeVisible({ timeout: 5000 });
      await activityTab.click();
    });

    await AllureReporter.step('Toggle Activity switch and restore state', async () => {
      const activityLabel = page.locator(generateE2eSelector('user_setting.activity.switch'));
      await expect(activityLabel).toBeVisible({ timeout: 5000 });

      const activityInput = activityLabel.locator('input[type="checkbox"]');
      const initialChecked = await activityInput.isChecked();

      await activityLabel.click();
      await expect(activityInput).toBeChecked({ checked: !initialChecked, timeout: 5000 });

      await activityLabel.click();
      await expect(activityInput).toBeChecked({ checked: initialChecked, timeout: 5000 });
    });
  });
});
