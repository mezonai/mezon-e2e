import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Channel Messages - Forward Message to DM Sync', () => {
  const accountA = AccountCredentials['account2-1'];
  const accountB = AccountCredentials['account2-2'];
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ dual }) => {
    await setupDualUsersSequentially(dual, accountA, accountB, directFriendsUrl);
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

  test('TC01: User A forwards a channel message to User B DM and User B receives it in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User A forwards a message from a clan channel to User B's DM, User B receives the forwarded message in the DM conversation in realtime.

      **Test Steps:**
      1. Establish mutual friendship and open DM between User A and User B
      2. User A creates a clan and sends a text message in the default channel
      3. User A opens the Forward Message modal, selects User B, and sends
      4. User B verifies the forwarded message appears in the DM conversation in realtime
    `);

    await AllureReporter.addLabels({
      tag: ['channel-message', 'forward-message', 'direct-message', 'multi-user'],
    });

    await AllureReporter.step('Ensure mutual friends and open DM', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
      await Promise.all([friendPageA.createDM(userNameB), friendPageB.createDM(userNameA)]);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const msgText = `Forward channel msg ${unique}`;

    try {
      await AllureReporter.step('User A creates clan and sends a channel message', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await messageHelperA.sendTextMessage(msgText);
        const msgItemA = messageHelperA.getMessageItemLocator().filter({ hasText: msgText }).last();
        await expect(msgItemA).toBeVisible({ timeout: 15000 });
      });

      await AllureReporter.step(
        'User A forwards the channel message to User B DM and User B receives it',
        async () => {
          const msgItemA = messageHelperA
            .getMessageItemLocator()
            .filter({ hasText: msgText })
            .last();
          await messageHelperA.forwardMessage(msgItemA, userNameB);
          await expect(pageB.getByText(msgText).last()).toBeVisible({ timeout: 15000 });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
