import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Settings - Chat & Quick Reaction Settings', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: 'User Settings - Chat',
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

  test('TC01: Toggle Quick Reply and Only Friends DM switches, and open Quick Reaction picker', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'chat-settings'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Chat tab', async () => {
      await profilePage.openUserSettingProfile();
      const chatTab = page
        .locator('button, div')
        .filter({ hasText: /^Chat$/i })
        .first();
      await expect(chatTab).toBeVisible({ timeout: 5000 });
      await chatTab.click();
      await expect(page.locator('#quick_reaction-button')).toBeVisible({ timeout: 5000 });
    });

    await AllureReporter.step('Toggle Quick Reply switch and restore', async () => {
      const quickReplyLabel = page.locator(
        generateE2eSelector('user_setting.chat.quick_reply_switch')
      );
      const quickReplyInput = quickReplyLabel.locator('input[role="switch"]');
      const initialChecked = await quickReplyInput.isChecked();

      await quickReplyLabel.click();
      await expect(quickReplyInput).toBeChecked({ checked: !initialChecked, timeout: 5000 });

      await quickReplyLabel.click();
      await expect(quickReplyInput).toBeChecked({ checked: initialChecked, timeout: 5000 });
    });

    await AllureReporter.step('Toggle Only Friends DM switch and restore', async () => {
      const onlyFriendsLabel = page.locator(
        '[data-e2e="user_setting-chat-only_friends_dm_switch"]'
      );
      const onlyFriendsInput = onlyFriendsLabel.locator('input[role="switch"]');
      const initialChecked = await onlyFriendsInput.isChecked();

      await onlyFriendsLabel.click();
      await expect(onlyFriendsInput).toBeChecked({ checked: !initialChecked, timeout: 5000 });

      await onlyFriendsLabel.click();
      await expect(onlyFriendsInput).toBeChecked({ checked: initialChecked, timeout: 5000 });
    });

    await AllureReporter.step('Open and close Quick Reaction emoji picker', async () => {
      const quickReactionBtn = page.locator('#quick_reaction-button');
      await quickReactionBtn.click();
      await expect(quickReactionBtn).toHaveAttribute('aria-expanded', 'true', { timeout: 5000 });
      await quickReactionBtn.click();
      await expect(quickReactionBtn).toHaveAttribute('aria-expanded', 'false', { timeout: 5000 });
    });
  });
});
