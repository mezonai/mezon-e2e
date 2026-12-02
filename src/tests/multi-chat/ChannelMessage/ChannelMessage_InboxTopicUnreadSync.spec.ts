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

test.describe('Channel Messages - Inbox Unread Topic Count & Indicator Sync', () => {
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

  test('TC01: User A creates a Topic reply and User B sees the unread topic in Inbox Topics tab and opens it', async ({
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
      **Test Objective:** Verify that when User A creates a Topic reply while User B has not opened the Topic, User B sees the Topic listed in Inbox -> Topics tab and can jump to/open it.
    `);
    await AllureReporter.addLabels({ tag: ['inbox', 'topic', 'unread', 'multi-user'] });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const rootMsg = `Inbox topic root ${unique}`;
    const topicReply = `Inbox topic reply ${unique}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
        await clanPageB.openChannelByName('general');
      });

      await AllureReporter.step('User A creates a Topic and sends a reply inside it', async () => {
        await messageHelperA.sendTextMessage(rootMsg);
        const rootLocatorA = messageHelperA
          .getMessageItemLocator()
          .filter({ hasText: rootMsg })
          .last();
        await expect(rootLocatorA).toBeVisible({ timeout: 15000 });

        await messageHelperA.createTopicFromMessageItem(rootLocatorA, topicReply, false);
        await expect(pageB.getByText(rootMsg).last()).toBeVisible({ timeout: 15000 });
      });

      await AllureReporter.step(
        'User B opens Inbox -> Topics tab, sees the topic, and clicks to open it',
        async () => {
          const closeBannerBtn = pageB.locator('button[aria-label="Close"]').first();
          if (await closeBannerBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
            await closeBannerBtn.click();
          }

          await messageHelperB.openHeaderInboxButton();
          const topicsTab = pageB.getByRole('button', { name: /^Topics/i }).first();
          await expect(topicsTab).toBeVisible({ timeout: 5000 });
          await expect(topicsTab).toContainText(/\d+/, { timeout: 10000 });
          await topicsTab.click();

          const topicCard = pageB
            .locator('[data-e2e="chat-channel_message-inbox-topics"]')
            .filter({ hasText: rootMsg })
            .first();
          await expect(topicCard).toBeVisible({ timeout: 15000 });
          await expect(topicCard.locator('span.rounded-full').first()).toBeVisible({
            timeout: 5000,
          });

          await topicCard.hover();
          const jumpBtn = topicCard
            .locator('[data-e2e="chat-channel_message-inbox-topics-button-jump"]')
            .first();
          await expect(jumpBtn).toBeVisible({ timeout: 5000 });
          await jumpBtn.click();

          await expect(messageHelperB.getTopicMessageItemByText(topicReply).last()).toBeVisible({
            timeout: 15000,
          });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
