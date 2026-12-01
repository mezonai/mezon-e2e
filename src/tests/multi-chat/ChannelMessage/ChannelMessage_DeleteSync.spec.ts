import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { MessagePage } from '@/pages/MessagePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Channel Messages - Realtime Message Deletion Sync', () => {
  const accountA = AccountCredentials['account2-1'];
  const accountB = AccountCredentials['account2-2'];
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
  let clanFactory: ClanFactory | undefined;

  test.beforeEach(async ({ dual }) => {
    await setupDualUsersSequentially(dual, accountA, accountB, directFriendsUrl);
  });

  test.afterEach(async ({ dual }) => {
    const factoryToCleanup = clanFactory;
    clanFactory = undefined;
    try {
      await factoryToCleanup?.cleanupClan(dual.pageA);
    } finally {
      await dual.parallel({
        A: page => AuthHelper.logout(page),
        B: page => AuthHelper.logout(page),
      });
    }
  });

  test('TC01: User A deletes a channel message and User B sees it removed in realtime without reload', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({
      tag: ['channel-message', 'message-delete-sync', 'multi-user'],
    });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messagePageA = new MessagePage(pageA);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    const unique = Date.now().toString(36).slice(-6);
    const messageToDelete = `Delete in channel ${unique}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step('User A creates clan and invites User B', async () => {
      await currentFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'ChanDelSync',
          suiteName: 'Channel Delete Sync',
        }),
        pageA
      );
      await clanPageA.clickButtonInvitePeopleFromMenu();
      const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
      await clanPageB.joinClanByUrlInvite(inviteUrl);
    });

    await AllureReporter.step('User A sends a message and User B sees it in channel', async () => {
      await messageHelperA.sendTextMessage(messageToDelete);
      const msgItemB = messageHelperB
        .getMessageItemLocator()
        .filter({ hasText: messageToDelete })
        .last();
      await expect(msgItemB).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step(
      'User A deletes message and User B observes realtime removal',
      async () => {
        const msgItemA = messageHelperA
          .getMessageItemLocator()
          .filter({ hasText: messageToDelete })
          .last();
        await expect(msgItemA).toBeVisible({ timeout: 5000 });
        await messagePageA.deleteLastMessage();

        const deletedMsgB = messageHelperB
          .getMessageItemLocator()
          .filter({ hasText: messageToDelete });
        await expect(deletedMsgB).toHaveCount(0, { timeout: 15000 });
      }
    );
  });
});
