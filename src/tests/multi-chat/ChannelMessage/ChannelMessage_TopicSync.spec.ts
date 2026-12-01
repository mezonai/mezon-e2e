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

test.describe('Channel Messages - Realtime Topic Discussion Sync', () => {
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

  test('TC01: User A creates a Topic from message and exchanges realtime replies with User B', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'topic', 'multi-user'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messagePageA = new MessagePage(pageA);
    const messagePageB = new MessagePage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    const unique = Date.now().toString(36).slice(-6);
    const baseMessage = `Topic base ${unique}`;
    const topicMsgA = `Topic msg A ${unique}`;
    const topicMsgB = `Topic reply B ${unique}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step('User A creates clan and invites User B', async () => {
      await currentFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'TopicSync',
          suiteName: 'Topic Multi-Chat Sync',
        }),
        pageA
      );
      await clanPageA.clickButtonInvitePeopleFromMenu();
      const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
      await clanPageB.joinClanByUrlInvite(inviteUrl);
    });

    await AllureReporter.step(
      'User A creates Topic from message and sends first topic reply',
      async () => {
        await messageHelperA.sendTextMessage(baseMessage);
        await messageHelperA.createTopicToInitMessage(baseMessage);

        const viewTopicBtnA = await messagePageA.getLastViewTopicButton();
        await expect(viewTopicBtnA).toBeVisible({ timeout: 10000 });
        await viewTopicBtnA.click();

        const topicInputA = await messagePageA.getTopicInput();
        await expect(topicInputA).toBeVisible({ timeout: 5000 });

        await messageHelperA.sendMessageInThread(topicMsgA);
        await expect(messageHelperA.getTopicMessageItemByText(topicMsgA)).toBeVisible({
          timeout: 10000,
        });
      }
    );

    await AllureReporter.step(
      'User B opens Topic, verifies User A message, and replies in realtime',
      async () => {
        const viewTopicBtnB = await messagePageB.getLastViewTopicButton();
        await expect(viewTopicBtnB).toBeVisible({ timeout: 15000 });
        await viewTopicBtnB.click();

        const topicInputB = await messagePageB.getTopicInput();
        await expect(topicInputB).toBeVisible({ timeout: 5000 });

        await expect(messageHelperB.getTopicMessageItemByText(topicMsgA)).toBeVisible({
          timeout: 15000,
        });

        await messageHelperB.sendMessageInThread(topicMsgB);
        await expect(messageHelperA.getTopicMessageItemByText(topicMsgB)).toBeVisible({
          timeout: 15000,
        });
      }
    );
  });
});
