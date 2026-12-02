import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Channel Messages - Realtime Thread Emoji Reaction Sync', () => {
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

  test('TC01: User B reacts to a message inside a public thread and User A sees the reaction in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User B adds an emoji reaction to User A's message inside a public thread, User A sees the reaction pill appear and update in realtime.
    `);
    await AllureReporter.addLabels({ tag: ['thread', 'reaction', 'realtime-sync', 'multi-user'] });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const rootMsg = `Thread react root ${unique}`;
    const publicThreadName = `thr-react-${unique}`;
    const threadMsg = `Thread react target ${unique}`;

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
          await messageHelperA.sendTextMessage(threadMsg);
          await expect(pageA.getByText(threadMsg).last()).toBeVisible({ timeout: 10000 });
        }
      );

      await AllureReporter.step(
        'User B opens the thread, reacts to the message, and User A sees the reaction in realtime',
        async () => {
          const threadsBtnB = pageB
            .locator('button[title="Threads"], button[aria-label="Threads"]')
            .first();
          await expect(threadsBtnB).toBeVisible({ timeout: 5000 });
          await threadsBtnB.click();

          const threadItemB = pageB.getByText(publicThreadName).last();
          await expect(threadItemB).toBeVisible({ timeout: 10000 });
          await threadItemB.click();

          const targetItemB = messageHelperB
            .getMessageItemLocator()
            .filter({ hasText: threadMsg })
            .last();
          await expect(targetItemB).toBeVisible({ timeout: 15000 });

          await targetItemB.click({ button: 'right' });
          const addReactionItem = pageB.getByText(/^Add Reaction$/i).first();
          await expect(addReactionItem).toBeVisible({ timeout: 5000 });
          await addReactionItem.click();

          const pickerEmoji = pageB.locator('img[src*="emojis"]').last();
          await expect(pickerEmoji).toBeVisible({ timeout: 5000 });
          await pickerEmoji.click();

          const reactionPillB = pageB.getByRole('button', { name: '1' }).last();
          await expect(reactionPillB).toBeVisible({ timeout: 10000 });

          const reactionPillA = pageA.getByRole('button', { name: '1' }).last();
          await expect(reactionPillA).toBeVisible({ timeout: 10000 });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
