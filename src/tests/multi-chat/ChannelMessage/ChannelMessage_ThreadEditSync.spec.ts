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

test.describe('Channel Messages - Realtime Thread Message Edit Sync', () => {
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

  test('TC01: User A edits a message inside a public thread and User B sees the update in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messagePageA = new MessagePage(pageA);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User A edits a message inside a public thread, User B viewing the thread sees the updated message in realtime.
    `);

    await AllureReporter.addLabels({
      tag: ['channel-message', 'thread', 'edit-message', 'realtime-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const rootMsg = `Thread edit root ${unique}`;
    const publicThreadName = `thr-edit-${unique}`;
    const origMsg = `Thread orig ${unique}`;
    const editedMsg = `Thread edited ${unique}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      await AllureReporter.step(
        'User A creates public thread and sends a message inside it',
        async () => {
          await messageHelperA.sendTextMessage(rootMsg);
          const rootLocator = messageHelperA
            .getMessageItemLocator()
            .filter({ hasText: rootMsg })
            .last();
          await expect(rootLocator).toBeVisible({ timeout: 15000 });

          await messageHelperA.createThread(rootLocator, publicThreadName);
          await clanPageA.openChannelByName(publicThreadName);
          await messageHelperA.sendTextMessage(origMsg);
          await expect(pageA.getByText(origMsg).last()).toBeVisible({ timeout: 10000 });
        }
      );

      await AllureReporter.step(
        'User B opens thread, sees original message, and observes realtime edit by User A',
        async () => {
          const threadsBtnB = pageB
            .locator('button[title="Threads"], button[aria-label="Threads"]')
            .first();
          await expect(threadsBtnB).toBeVisible({ timeout: 5000 });
          await threadsBtnB.click();

          const threadItemB = pageB.getByText(publicThreadName).last();
          await expect(threadItemB).toBeVisible({ timeout: 10000 });
          await threadItemB.click();

          await expect(pageB.getByText(origMsg).last()).toBeVisible({ timeout: 15000 });

          const msgItemA = messageHelperA
            .getMessageItemLocator()
            .filter({ hasText: origMsg })
            .last();
          await messagePageA.editMessage(msgItemA, editedMsg);
          await expect(pageB.getByText(editedMsg).last()).toBeVisible({ timeout: 15000 });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
