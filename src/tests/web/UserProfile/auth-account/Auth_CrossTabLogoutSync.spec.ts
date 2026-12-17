import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Authentication - Cross-Tab Account Sync (PR #14413)', () => {
  const credentials = AccountCredentials.account2;
  const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test('TC01: Logging out in one tab redirects or reloads sibling tab out of authenticated chat (PR #14413)', async ({
    context,
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['auth', 'cross-tab', 'pr-14413'] });

    const authenticated = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, friendsUrl, authenticated);

    const siblingPage = await context.newPage();
    await siblingPage.goto(friendsUrl, { waitUntil: 'domcontentloaded' });
    await expect(
      siblingPage
        .locator('[data-e2e="user_setting-profile-button_setting"], [data-e2e="friend_page-tab"]')
        .first()
    ).toBeVisible({ timeout: 20000 });

    await AllureReporter.step('Log out from primary tab', async () => {
      await AuthHelper.logout(page, false);
    });

    await AllureReporter.step('Verify sibling tab reacts to cross-tab logout', async () => {
      await siblingPage.waitForTimeout(2000);
      const stillOnAuthedChat = await siblingPage
        .locator('[data-e2e="user_setting-profile-button_setting"]')
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      const onLoginOrReloaded =
        !stillOnAuthedChat ||
        siblingPage.url().includes('authentication') ||
        siblingPage.url().includes('login');
      expect(onLoginOrReloaded).toBe(true);
    });

    await siblingPage.close();
  });
});
