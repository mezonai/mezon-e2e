import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { expect, test } from '@/fixtures/dual.fixture';
import { FriendPage } from '@/pages/FriendPage';
import { MessagePage } from '@/pages/MessagePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Direct Message - Realtime Reply & Pin/Unpin Message', () => {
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

  test('TC01: User B replies to User A DM message, User A pins and unpins it, and User B sees Pinned Messages sync', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'reply', 'pin-message'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messagePageA = new MessagePage(pageA);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    const unique = Date.now().toString(36).slice(-6);
    const origMsg = `DM pin target ${unique}`;
    const replyMsg = `DM reply text ${unique}`;

    await AllureReporter.step('Ensure mutual friends and open DM', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
      await Promise.all([friendPageA.createDM(userNameB), friendPageB.createDM(userNameA)]);
    });

    await AllureReporter.step(
      'User A sends message, pins it, and User B verifies Pinned Messages',
      async () => {
        await messageHelperA.sendTextMessage(origMsg);
        const msgItemA = messageHelperA.getMessageItemLocator().filter({ hasText: origMsg }).last();
        await expect(msgItemA).toBeVisible({ timeout: 15000 });
        await messageHelperA.pinMessage(msgItemA);

        const pinnedBtnB = pageB
          .locator('button[title="Pinned Messages"], button[aria-label="Pinned Messages"]')
          .first();
        await expect(pinnedBtnB).toBeVisible({ timeout: 5000 });
        await pinnedBtnB.click();

        await expect(pageB.getByText(origMsg).last()).toBeVisible({ timeout: 10000 });
        await pageB.keyboard.press('Escape');
      }
    );

    await AllureReporter.step(
      'User B replies to User A message and User A receives it',
      async () => {
        const msgItemB = messageHelperB.getMessageItemLocator().filter({ hasText: origMsg }).last();
        await expect(msgItemB).toBeVisible({ timeout: 15000 });

        await messageHelperB.replyToMessage(msgItemB, replyMsg);
        await expect(pageA.getByText(replyMsg).last()).toBeVisible({ timeout: 15000 });
      }
    );

    await AllureReporter.step('User A unpins message and verifies it is removed', async () => {
      await messagePageA.unpinMessageFromPinnedList(origMsg);
      expect(await messagePageA.verifyMessageIsUnpinned(origMsg)).toBe(true);
    });
  });
});
