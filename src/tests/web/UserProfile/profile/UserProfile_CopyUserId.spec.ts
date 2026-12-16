import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Profile - Copy User ID from Footer Profile', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: 'Copy User ID',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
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

  test('TC01: Clicking Copy User ID in Footer Profile copies numeric user ID to clipboard', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'copy-user-id'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open Footer Profile modal and click Copy User ID', async () => {
      await profilePage.openFooterProfileModal();
      const footerModal = page.locator('.bg-outside-footer').first();
      await expect(footerModal).toBeVisible({ timeout: 5000 });

      const copyIdBtn = footerModal.getByText('Copy User ID', { exact: false }).last();
      await expect(copyIdBtn).toBeVisible({ timeout: 5000 });
      await copyIdBtn.click();
    });

    await AllureReporter.step('Verify clipboard contains valid User ID', async () => {
      await page.waitForTimeout(300);
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied.trim()).toMatch(/^\d{10,}$/);
    });
  });
});
