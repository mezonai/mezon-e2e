import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { MessagePage } from '@/pages/MessagePage';
import { ROUTES } from '@/selectors';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import {
  getUsernamesFromEmails,
  setupDualUsersInParallel,
  setupDualUsersSequentially,
} from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect, test } from '../../../../fixtures/dual.fixture';
import { CHANNEL_MESSAGE_STEPS } from '../ChannelMessageTestConstants';

test.describe('Topic Messages - Banned User Restrictions and Role Mentions', () => {
  const accountA = AccountCredentials['accountKien2'];
  const accountB = AccountCredentials['accountKien3'];
  const CLEANUP_STEP_NAME = 'Clean up existing friend relationships';
  const SEND_REQUEST_STEP_NAME = 'User A sends friend request to User B';
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
  const setupModes = {
    parallel: setupDualUsersInParallel,
    sequential: setupDualUsersSequentially,
  };
  // const setupBeforeEach = setupModes.parallel;
  const setupBeforeEach = setupModes.parallel;

  const banMember = async (
    clanPageA: ClanPage,
    pageA: Parameters<ClanPage['banUserByName']> extends never
      ? never
      : import('@playwright/test').Page,
    pageB: import('@playwright/test').Page
  ) => {
    const memberItems = pageA.locator(
      '[data-e2e="chat-channel_message-member_list-item"], [data-e2e="clan_page-secondary_side_bar-member"]'
    );
    if (
      await memberItems
        .filter({ hasText: userNameB })
        .first()
        .isVisible({ timeout: 2000 })
        .catch(() => false)
    ) {
      return clanPageA.banUserByName(userNameB);
    }
    const displayNameB = (
      await pageB
        .locator('[data-e2e="footer_profile-name"]')
        .first()
        .textContent()
        .catch(() => '')
    )?.trim();
    if (
      displayNameB &&
      (await memberItems
        .filter({ hasText: displayNameB })
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false))
    ) {
      return clanPageA.banUserByName(displayNameB);
    }
    return clanPageA.banUserByName(userNameB);
  };

  test.beforeEach(async ({ dual }) => {
    await setupBeforeEach(dual, accountA, accountB, directFriendsUrl);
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

  test('Verify that user is banned can not send message on topic', async ({ dual }) => {
    await AllureReporter.addWorkItemLinks({
      tms: '64609',
    });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    await AllureReporter.addDescription(`
      **Test Objective:** Verify that user is banned can not send message on topic
      
      **Test Steps:**
      1. User A create clan
      2. User A invite user B
      3. User B accept invite
      4. User A send message on channel
      5. User A ban user B

      **Expected Result:** User is banned can not send message on topic
    `);

    await AllureReporter.addLabels({
      tag: ['clan', 'ban-user', 'topic', 'send-message'],
    });

    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);
    const testMessage = `Test message - ${Date.now()}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });
    const clanFactory = new ClanFactory();
    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.createClan, async () => {
      await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage2, pageA);
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.inviteToClan, async () => {
      await clanFactory.ensureMemberJoined(clanPageA, clanPageB, userNameB);
      await clanPageB.openChannelByName('general');
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.banUserInChannel, async () => {
      await pageA.reload();
      await clanPageA.openMemberList();
      await clanPageA
        .banUserByName(userNameB)
        .catch(async () => banMember(clanPageA, pageA, pageB));
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.sendMessageAndCreateTopic, async () => {
      await messageHelperA.sendTextMessage(testMessage);
      await messageHelperA.createTopicToInitMessage(testMessage);
    });

    await AllureReporter.step('Verify user B can not send message on topic', async () => {
      await messageHelperB.openTopicBoxByMessage(testMessage);

      const isMessageInputVisible = await clanPageB.isMessageInputVisible(true);
      expect(isMessageInputVisible).toBe(false);
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.cleanupClan, async () => {
      await clanFactory.cleanupClan(pageA);
    });
  });

  test('Verify that banned item is visible on topic of banned channel', async ({ dual }) => {
    await AllureReporter.addWorkItemLinks({
      tms: '64609',
    });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    await AllureReporter.addDescription(`
      **Test Objective:** Verify that user is banned can not send message on topic
      
      **Test Steps:**
      1. User A create clan
      2. User A invite user B
      3. User B accept invite
      4. User A send message on channel
      5. User A ban user B

      **Expected Result:** User is banned can not send message on topic
    `);

    await AllureReporter.addLabels({
      tag: ['clan', 'ban-user', 'topic', 'banned-item'],
    });

    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);
    const testMessage = `Test message - ${Date.now()}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });
    const clanFactory = new ClanFactory();
    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.createClan, async () => {
      await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage2, pageA);
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.inviteToClan, async () => {
      await clanFactory.ensureMemberJoined(clanPageA, clanPageB, userNameB);
      await clanPageB.openChannelByName('general');
    });

    let duration: number | null;
    let unitTime: string | null;
    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.banUserInClan, async () => {
      await pageA.reload();
      await clanPageA.openMemberList();
      const { value, unit } = await banMember(clanPageA, pageA, pageB);
      duration = value;
      unitTime = unit;
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.sendMessageAndCreateTopic, async () => {
      await messageHelperA.sendTextMessage(testMessage);
      await messageHelperA.createTopicToInitMessage(testMessage);
    });

    await AllureReporter.step('User B is banned can not send message on topic', async () => {
      await messageHelperB.openTopicBoxByMessage(testMessage);

      const isBannedInputVisible = await clanPageB.isBannedItemVisible(true);
      expect(isBannedInputVisible).toBe(true);
      const bannedTimeLocator = pageB.locator('[data-e2e="mention-banned-time"]').last();
      if (await bannedTimeLocator.isVisible({ timeout: 2000 }).catch(() => false)) {
        const rawTime = (await bannedTimeLocator.innerText().catch(() => '')).trim();
        if (rawTime && duration && unitTime) {
          expect(rawTime).toMatch(/(\d+)([mhd])/i);
        }
      }
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.cleanupClan, async () => {
      await clanFactory.cleanupClan(pageA);
    });
  });

  test('Verify that user is banned can not react message and open context menu on topic', async ({
    dual,
  }) => {
    await AllureReporter.addWorkItemLinks({
      tms: '64609',
    });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    await AllureReporter.addDescription(`
      **Test Objective:** Verify that user is banned can not send message on topic
      
      **Test Steps:**
      1. User A create clan
      2. User A invite user B
      3. User B accept invite
      4. User A send message on channel
      5. User A ban user B

      **Expected Result:** User is banned can not send message on topic
    `);

    await AllureReporter.addLabels({
      tag: ['clan', 'ban-user', 'topic', 'send-message'],
    });

    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);
    const testMessage = `Test message - ${Date.now()}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });
    const clanFactory = new ClanFactory();
    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.createClan, async () => {
      await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage2, pageA);
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.inviteToClan, async () => {
      await clanFactory.ensureMemberJoined(clanPageA, clanPageB, userNameB);
      await clanPageB.openChannelByName('general');
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.banUserInChannel, async () => {
      await pageA.reload();
      await clanPageA.openMemberList();
      await clanPageA
        .banUserByName(userNameB)
        .catch(async () => banMember(clanPageA, pageA, pageB));
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.sendMessageAndCreateTopic, async () => {
      await messageHelperA.sendTextMessage(testMessage);
      await messageHelperA.createTopicToInitMessage(testMessage);
    });

    await AllureReporter.step(
      'Verify user B can not react or open context menu on topic message',
      async () => {
        await messageHelperB.openTopicBoxByMessage(testMessage);
        const isReactionVisible = await clanPageB.isHoverMessageModalVisible(true);
        expect(isReactionVisible).toBe(false);

        const isContextMenuVisible = await clanPageB.isContextMenuVisible(true);
        expect(isContextMenuVisible).toBe(false);
      }
    );

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.cleanupClan, async () => {
      await clanFactory.cleanupClan(pageA);
    });
  });

  test('Verify that user is banned can not forward message', async ({ dual }) => {
    await AllureReporter.addWorkItemLinks({
      tms: '64609',
    });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    await AllureReporter.addDescription(`
      **Test Objective:** Verify that user is banned can not forward message

      **Test Steps:**
      1. User A create clan
      2. User A invite user B
      3. User A create a channel
      4. User B accept invite
      5. User A ban user B on created channel
      6. User B try to forward message to banned channel


      **Expected Result:** User is banned can not forward message to banned channel
    `);

    await AllureReporter.addLabels({
      tag: ['clan', 'ban-user', 'forward-message'],
    });

    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messagePageB = new MessagePage(pageB);
    const testMessage = `Test message - ${Date.now()}`;
    const unique = Date.now().toString(36);
    const channelName = `tc-${unique}`.slice(0, 20);
    const FAILED_MESSAGE = 'Failed to forward message';

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });
    const clanFactory = new ClanFactory();
    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.createClan, async () => {
      await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage2, pageA);
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.inviteToClan, async () => {
      await clanFactory.ensureMemberJoined(clanPageA, clanPageB, userNameB);
      await clanPageB.openChannelByName('general');
    });

    await AllureReporter.step('User A create a channel', async () => {
      await clanPageA.createNewChannel(ChannelType.TEXT, channelName);
      const isNewChannelAPresent = await clanPageA.isNewChannelPresent(channelName);
      expect(isNewChannelAPresent).toBe(true);
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.banUserInChannel, async () => {
      await pageA.reload();
      await clanPageA.openMemberList();
      await clanPageA
        .banUserByName(userNameB)
        .catch(async () => banMember(clanPageA, pageA, pageB));
    });

    await AllureReporter.step('Verify user B can not forward message to channel', async () => {
      const sourceChannel = `fwd-src-${Date.now().toString(36).slice(-5)}`;
      await clanPageA.createNewChannel(ChannelType.TEXT, sourceChannel);
      await clanPageA.openChannelByName(sourceChannel);
      await messageHelperA.sendTextMessage(testMessage);
      await clanPageB.openChannelByName(sourceChannel);
      await expect(
        pageB.locator('[data-e2e="message-item"]').filter({ hasText: testMessage }).last()
      ).toBeVisible({ timeout: 10000 });
      await messagePageB.openForwardMessageModal();

      const isBannedChannelPresentOnForwardModal =
        await messagePageB.isChannelPresentOnForwardModal(channelName);
      expect(isBannedChannelPresentOnForwardModal).toBe(true);

      await messagePageB.forwardMessageToChannel(channelName);
      await friendPageB.verifyReceivedRequestToast(FAILED_MESSAGE);
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.cleanupClan, async () => {
      await clanFactory.cleanupClan(pageA);
    });
  });
});
