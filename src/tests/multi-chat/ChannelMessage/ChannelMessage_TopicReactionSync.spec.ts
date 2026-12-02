import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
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

test.describe('Channel Messages - Realtime Topic Emoji Reaction Sync', () => {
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

  test('TC01: User B reacts to a Topic reply and User A sees the reaction in realtime', async ({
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
      **Test Objective:** Verify that when User B adds an emoji reaction to a message inside a Topic discussion, User A sees the reaction pill appear inside the Topic box in realtime.
    `);
    await AllureReporter.addLabels({ tag: ['topic', 'reaction', 'realtime-sync', 'multi-user'] });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const rootMsg = `Topic react root ${unique}`;
    const initialReply = `Topic react target ${unique}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      await AllureReporter.step(
        'User A creates Topic and both users open the Topic box',
        async () => {
          await messageHelperA.sendTextMessage(rootMsg);
          const rootLocatorA = messageHelperA
            .getMessageItemLocator()
            .filter({ hasText: rootMsg })
            .last();
          await expect(rootLocatorA).toBeVisible({ timeout: 15000 });

          await messageHelperA.createTopicFromMessageItem(rootLocatorA, initialReply, false);
          await messageHelperA.openTopicBoxByMessage(rootMsg);
          await messageHelperB.openTopicBoxByMessage(rootMsg);
          await expect(messageHelperB.getTopicMessageItemByText(initialReply).last()).toBeVisible({
            timeout: 15000,
          });
        }
      );

      await AllureReporter.step(
        'User B adds emoji reaction in Topic and User A sees it in realtime',
        async () => {
          const topicItemB = messageHelperB.getTopicMessageItemByText(initialReply).last();
          await topicItemB.click({ button: 'right' });

          const addReactionItem = pageB.getByText(/^Add Reaction$/i).first();
          await expect(addReactionItem).toBeVisible({ timeout: 5000 });
          await addReactionItem.click();

          const pickerEmoji = pageB.locator('img[src*="emojis"]').last();
          await expect(pickerEmoji).toBeVisible({ timeout: 5000 });
          await pickerEmoji.click();

          const topicBoxB = pageB.locator('[data-e2e="discussion-box-topic"]');
          const topicBoxA = pageA.locator('[data-e2e="discussion-box-topic"]');

          await expect(topicBoxB.getByRole('button', { name: '1' }).last()).toBeVisible({
            timeout: 10000,
          });
          await expect(topicBoxA.getByRole('button', { name: '1' }).last()).toBeVisible({
            timeout: 10000,
          });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
