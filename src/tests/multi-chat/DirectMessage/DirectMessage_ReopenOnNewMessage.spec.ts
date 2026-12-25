import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { test } from '@/fixtures/dual.fixture';
import { FriendPage } from '@/pages/FriendPage';
import { MessagePage } from '@/pages/MessagePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails, setupDualUsersInParallel } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect } from '@playwright/test';

test.describe('Direct Messages - Reopen Closed DM on First New Message (PR #14478)', () => {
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

  test('Verify closed DM reappears in User A DM list on User B first new message (MEZON-1843)', async ({
    dual,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.CRITICAL,
    });
    await AllureReporter.addLabels({ tag: ['direct-message', 'closed-dm', 'pr-14478'] });
    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User A closes a DM with User B and User B sends a single new message, the DM reappears in User A's DM list immediately without requiring a second message.
    `);

    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messagePageA = new MessagePage(pageA);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    const unique = Date.now().toString(36).slice(-6);
    const initMsg = `Init DM ${unique}`;
    const reopenMsg = `Reopen DM ${unique}`;

    await AllureReporter.step('Ensure User A and User B are mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    await AllureReporter.step('Open DM and exchange an initial message', async () => {
      await Promise.all([friendPageA.createDM(userNameB), friendPageB.createDM(userNameA)]);
      await messageHelperA.sendTextMessage(initMsg);
      await expect(pageA.getByText(initMsg).last()).toBeVisible({ timeout: 15000 });
      await expect(pageB.getByText(initMsg).last()).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step('User A closes the DM with User B', async () => {
      await pageA.goto(directFriendsUrl, { waitUntil: 'domcontentloaded' });
      await messagePageA.closeDM(userNameB);
      await expect.poll(() => messagePageA.isDMClosed(userNameB), { timeout: 10000 }).toBe(true);
    });

    await AllureReporter.step(
      'User B sends a single new message and User A sees the DM reappear with the message',
      async () => {
        await messageHelperB.sendTextMessage(reopenMsg);
        await expect(pageB.getByText(reopenMsg).last()).toBeVisible({ timeout: 15000 });

        const dmUsernameA = pageA
          .locator(generateE2eSelector('chat.direct_message.chat_item.username'))
          .filter({ hasText: userNameB })
          .first();
        await expect(dmUsernameA).toBeVisible({ timeout: 15000 });

        await dmUsernameA.click();
        await expect(pageA.getByText(reopenMsg).last()).toBeVisible({ timeout: 15000 });
      }
    );
  });
});
