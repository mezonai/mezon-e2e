import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { test } from '@/fixtures/dual.fixture';
import { FriendPage } from '@/pages/FriendPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails, setupDualUsersInParallel } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect } from '@playwright/test';

test.describe('Direct Messages - Realtime Peer Display Name Sync in DM List (PR #14515)', () => {
  const accountA = AccountCredentials['account2-3'];
  const accountB = AccountCredentials['account2-4'];
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ dual }) => {
    await setupDualUsersInParallel(dual, accountA, accountB, directFriendsUrl);
  });

  test.afterEach(async ({ dual }) => {
    await dual.parallel({
      A: async page => {
        await AuthHelper.logout(page);
      },
      B: async page => {
        await AuthHelper.logout(page);
      },
    });
  });

  test('Verify User A DM list updates immediately when User B changes display name (MEZON-1919)', async ({
    dual,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['direct-message', 'profile-sync', 'pr-14515'] });

    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const profilePageB = new ProfilePage(pageB);

    await AllureReporter.step('Ensure mutual friends and open DM', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
      await friendPageA.createDM(userNameB);
    });

    const newDisplayName = `SyncName_${Date.now().toString(36).slice(-5)}`;
    let originalDisplayName = '';

    await profilePageB.openUserSettingProfile();
    await profilePageB.openProfileTab();
    await profilePageB.openUserProfileTab();

    const displayNameInput = pageB
      .locator(generateE2eSelector('user_setting.profile.user_profile.input.display_name'))
      .first();
    await expect(displayNameInput).toBeVisible({ timeout: 5000 });
    originalDisplayName = await displayNameInput.inputValue();

    try {
      await AllureReporter.step('User B updates display name and saves', async () => {
        await displayNameInput.fill(newDisplayName);
        await profilePageB.saveChangesUserProfile();
      });

      await AllureReporter.step(
        'User A sees updated display name in DM list without reloading',
        async () => {
          const updatedRowA = pageA
            .locator(generateE2eSelector('chat.direct_message.chat_item.username'))
            .filter({ hasText: newDisplayName })
            .first();
          await expect(updatedRowA).toBeVisible({ timeout: 15000 });
        }
      );
    } finally {
      if (originalDisplayName) {
        await displayNameInput.fill(originalDisplayName).catch(() => {});
        await profilePageB.saveChangesUserProfile().catch(() => {});
      }
    }
  });
});
