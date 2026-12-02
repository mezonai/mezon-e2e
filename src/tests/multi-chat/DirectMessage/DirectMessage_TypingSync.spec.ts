import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { expect, test } from '@/fixtures/dual.fixture';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Direct Message - Realtime Typing Indicator Sync', () => {
  const accountA = AccountCredentials['account2-1'];
  const accountB = AccountCredentials['account2-2'];
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ dual }) => {
    await setupDualUsersSequentially(dual, accountA, accountB, directFriendsUrl);
  });

  test.afterEach(async ({ dual }) => {
    await dual.parallel({
      A: page => AuthHelper.logout(page),
      B: page => AuthHelper.logout(page),
    });
  });

  test('TC01: User A types in DM composer, User B observes typing indicator and receives sent message', async ({
    dual,
  }) => {
    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User A types in a 1-1 Direct Message composer, User B observes the typing indicator and then receives the message in realtime upon submission.
    `);
    await AllureReporter.addLabels({
      tag: ['direct-message', 'typing', 'realtime-sync', 'multi-user'],
    });

    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);

    const unique = Date.now().toString(36).slice(-6);
    const dmMessage = `DM typing msg ${unique}`;

    await AllureReporter.step('Ensure mutual friends and open 1-1 DM', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
      await Promise.all([friendPageA.createDM(userNameB), friendPageB.createDM(userNameA)]);
    });

    await AllureReporter.step(
      'User A types in DM composer and User B observes typing',
      async () => {
        const inputA = pageA
          .locator('[data-e2e*="mention_input"], div[contenteditable="true"], textarea')
          .first();
        await expect(inputA).toBeVisible({ timeout: 10000 });
        await inputA.click();
        await inputA.pressSequentially(dmMessage, { delay: 80 });

        const typingIndicator = pageB
          .locator('[data-e2e*="typing"], div:has-text("is typing"), span:has-text("is typing")')
          .first();
        await expect(typingIndicator).toBeVisible({ timeout: 8000 });
      }
    );

    await AllureReporter.step('User A submits message and User B sees it in realtime', async () => {
      await pageA.keyboard.press('Enter');
      await expect(
        messageHelperA.getMessageItemLocator().filter({ hasText: dmMessage }).last()
      ).toBeVisible({ timeout: 10000 });
      await expect(pageB.getByText(dmMessage).last()).toBeVisible({ timeout: 15000 });
    });
  });
});
