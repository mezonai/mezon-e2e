import { ChannelSettingPage } from '@/pages/ChannelSettingPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { VoiceConnectionLogger } from '@/utils/voiceConnectionLogger';
import test, { expect } from '@playwright/test';
import { AccountCredentials } from '../../../../config/environment';

import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { MessagePage } from '@/pages/MessagePage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ChannelType } from '@/types/clan-page.types';
import generateRandomString from '@/utils/randomString';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { MessageTestHelpers } from '../../../../utils/messageHelpers';

test.describe('Channel Messages - Flash Settings, Jump Navigation, and Voice Chat', () => {
  const CHANNEL_MESSAGE_TAG = 'channel-message';
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account8;
  let voiceLogger: VoiceConnectionLogger | undefined;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage6,
      credentials,
    });
  });

  test.beforeEach(async ({ page }, testInfo) => {
    await AllureReporter.addWorkItemLinks({
      parrent_issue: '63366',
    });

    if (testInfo.title === 'Verify that can send voice channel link') {
      voiceLogger = new VoiceConnectionLogger(page);
      await voiceLogger.startMonitoring();
    }

    await TestSuiteHelper.setupBeforeEach({
      page,
      clanFactory,
      credentials,
    });

    if (voiceLogger) {
      await voiceLogger.logEnvironmentInfo();
    }
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test.afterEach(async ({ page }) => {
    // Print voice connection logs before logout
    if (voiceLogger) {
      voiceLogger.printLogs();
      voiceLogger = undefined;
    }
    await AuthHelper.logout(page);
  });

  test('Verify that flash message is match with settings', async ({ page }) => {
    const messageHelper = new MessageTestHelpers(page);
    await AllureReporter.addWorkItemLinks({
      tms: '64545',
    });

    await AllureReporter.addDescription(`
        **Test Objective:** Verify that flash message is match with settings

        **Test Steps:**
        1. Create a flash message
        2. Paste the flash message in the message input
        3. Wait for the flash message to appear
        4. Press enter
        5. Verify the flash message is match in the message input
        6. Send the flash message
        7. Verify the flash message is sent successfully

        **Expected Result:** Flash message is match with settings
      `);

    await AllureReporter.addLabels({
      tag: ['flash-message', 'quick-menu', CHANNEL_MESSAGE_TAG],
    });

    const clanPage = new ClanPage(page);
    const channelSettingsPage = new ChannelSettingPage(page);
    const unique = Date.now().toString(36).slice(-6);
    const command = unique;
    const messageContent = `This is a flash message test ${unique}`;

    await AllureReporter.step('Create flash message', async () => {
      await clanPage.openChannelSettings('general');
      await channelSettingsPage.openQuickMenuSettings();
      await channelSettingsPage.openFlashMessageModal();
      await channelSettingsPage.createFlashMessage(command, messageContent);
    });

    await AllureReporter.step('Verify new flash message in quick menu list', async () => {
      await channelSettingsPage.verifyFlashMessageInQuickMenuList(command, messageContent);
      await channelSettingsPage.closeChannelSettings();
    });

    await AllureReporter.step(
      'Verify new flash message is visble when user paste on message input',
      async () => {
        await messageHelper.verifyFlashMessageOnMessageInput(command, messageContent);
      }
    );

    await AllureReporter.attachScreenshot(page, 'Flash message in input is correct');
  });

  test('Verify that message content is edited after jump to the message', async ({ page }) => {
    const messageHelper = new MessageTestHelpers(page);
    const messagePage = new MessagePage(page);
    await AllureReporter.addWorkItemLinks({
      tms: '64595',
      github_issue: '9972',
    });

    await AllureReporter.addDescription(`
        **Test Objective:** Verify that message content is edited after jump to the message

        **Test Steps:**
        1. Send a message
        2. Pin the message
        3. Go to Pin list and jump to the message
        4. Edit message content
        5. Verify the message content is edited
        6. Reload and verify the message content is edited

        **Expected Result:** Message content is edited after jump to the message
      `);

    await AllureReporter.addLabels({
      tag: ['pin-message', CHANNEL_MESSAGE_TAG, 'edit-message'],
    });

    const originalMessage = `original message - ${generateRandomString(10)}`;
    const editedMessage = `edited message - ${generateRandomString(10)}`;

    await AllureReporter.step('Send a message', async () => {
      await messageHelper.sendTextMessage(originalMessage);
    });

    const lastMessage = await messagePage.getLastMessage();

    await AllureReporter.step('Pin the message', async () => {
      await messageHelper.pinLastMessage();
    });

    await AllureReporter.step('Go to Pin list and jump to the message', async () => {
      await messageHelper.openPinnedMessagesModal();
      await messageHelper.clickJumpToMessage(originalMessage);
      const isMessageVisible = await messageHelper.verifyMessageVisibleInMainChat(originalMessage);
      expect(isMessageVisible).toBeTruthy();
    });

    await AllureReporter.step('Edit message content', async () => {
      await messageHelper.editMessage(lastMessage, editedMessage);
    });

    await AllureReporter.step('Verify the message content is edited', async () => {
      await messageHelper.verifyLastMessageHasText(editedMessage);
    });

    await AllureReporter.step('Reload and verify the message content is edited', async () => {
      await page.reload();
      await messageHelper.verifyLastMessageHasText(editedMessage);
    });
  });

  test('Verify that can send voice channel link', async ({ page }) => {
    const logger = voiceLogger;
    if (!logger) {
      throw new Error('Voice connection logger was not initialized');
    }

    await AllureReporter.addWorkItemLinks({
      tms: '64645',
      github_issue: '9816',
    });

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that can send voice channel link

      **Test Steps:**
      1. Create new voice channel
      2. Join voice channel
      3. Copy voice channel link
      4. Send voice channel link in general channel
      4. Verify voice channel link is sent

      **Expected Result:** Voice channel link is sent
    `);

    await AllureReporter.addLabels({
      tag: ['voice-channel', 'send-voice-channel-link'],
    });
    const clanPage = new ClanPage(page);
    const messageHelper = new MessageTestHelpers(page);
    const ran = Math.floor(Math.random() * 999) + 1;
    const channelName = `voice-channel-${ran}`;

    await AllureReporter.step(`Create new voice channel: ${channelName}`, async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, channelName);
      const isNewChannelPresent = await clanPage.isNewChannelPresent(channelName);
      expect(isNewChannelPresent).toBe(true);
    });

    await AllureReporter.step('Join voice channel', async () => {
      console.log('\n📞 Starting Voice Channel Join Test...');
      console.log(`🔧 Voice Connection Logger: Ready`);

      // Check connection before join
      const connStatusBefore = await logger.checkConnectionStatus();
      console.log('Connection status before join:', connStatusBefore);

      await clanPage.joinVoiceChannel(channelName);

      // Small delay for connection to establish
      await page.waitForTimeout(2000);

      // Check connection after join
      const connStatusAfter = await logger.checkConnectionStatus();
      console.log('Connection status after join:', connStatusAfter);

      const isUserInVoiceChannel = await clanPage.isJoinVoiceChannel(channelName);

      // Log final status
      if (isUserInVoiceChannel) {
        console.log('✅ Voice channel join verification: PASSED');
      } else {
        console.log('❌ Voice channel join verification: FAILED');
      }

      expect(isUserInVoiceChannel).toBe(true);
    });

    await AllureReporter.step('Copy and send voice channel link', async () => {
      await clanPage.copyVoiceChannelLink();
      await clanPage.openChannelByName('general');
      await messageHelper.pasteAndSendText();
    });

    await AllureReporter.step('Verify voice channel link is sent', async () => {
      await page.reload();
      const isVoiceChannelLinkSent = await messageHelper.verifyLastMessageHasText(channelName);
      expect(isVoiceChannelLinkSent).toBe(true);
    });
  });

  test('Verify that can jump to pinned edited message is not makes DM and another channel/thread skeleton loading', async ({
    page,
  }) => {
    await AllureReporter.addWorkItemLinks({
      tms: '64699',
      github_issue: '9420',
    });

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that can jump to pinned edited message is not makes DM and another channel/thread skeleton loading

      **Test Steps:**
      1. Send a message
      2. Pin the message
      3. Edit the message content
      4. Go to Pin list and jump to the message
      5. Verify the message is visible in the main chat
      6. Go to DM list and return to the channel
      7. Verify the message is displayed in the channel

      **Expected Result:** Message is still displayed in the channel after going to DM list and return to the channel
    `);

    await AllureReporter.addLabels({
      tag: [CHANNEL_MESSAGE_TAG, 'jump-to-pinned-edited-message'],
    });
    const clanPage = new ClanPage(page);
    const messagePage = new MessagePage(page);
    const messageHelper = new MessageTestHelpers(page);

    const originalMessage = `original message - ${generateRandomString(10)}`;
    const editedMessage = `edited message - ${generateRandomString(10)}`;

    await AllureReporter.step('Send a message', async () => {
      await messageHelper.sendTextMessage(originalMessage);
    });

    const lastMessage = await messagePage.getLastMessage();

    await AllureReporter.step('Pin the message', async () => {
      await messageHelper.pinLastMessage();
    });

    await AllureReporter.step('Edit the message content', async () => {
      await messageHelper.editMessage(lastMessage, editedMessage);
    });

    await AllureReporter.step('Go to Pin list and jump to the message', async () => {
      await messageHelper.openPinnedMessagesModal();
      await messageHelper.clickJumpToMessage(editedMessage);
      const isMessageVisible = await messageHelper.verifyMessageVisibleInMainChat(editedMessage);
      expect(isMessageVisible).toBeTruthy();
    });

    await AllureReporter.step('Go to DM list and return to the channel', async () => {
      await clanPage.gotoDM();
      const clanItem = (await clanPage.getClanItemByName(clanFactory.getClanName())).first();
      await clanItem.click();
    });

    await AllureReporter.step('Verify the message is displayed in the channel', async () => {
      const isMessageVisible = await messageHelper.verifyMessageVisibleInMainChat(editedMessage);
      expect(isMessageVisible).toBeTruthy();
    });
  });

  test('Verify that user can send text message on voice channel', async ({ page }) => {
    await AllureReporter.addWorkItemLinks({
      tms: '65032',
      github_issue: '11018',
    });

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that user can send text message on voice channel

      **Test Steps:**
      1. Create voice channel
      2. User join to voice channel
      3. User open chat box
      4. User send text message to chat box

      **Expected Result:** User can send text message on voice channel
    `);

    await AllureReporter.addLabels({
      tag: ['voice-channel', 'text-message', 'chat-box'],
    });

    const ran = Math.floor(Math.random() * 999) + 1;
    const channelName = `voice-channel-${ran}`;
    const clanPage = new ClanPage(page);
    const messageHelper = new MessageTestHelpers(page);
    const profilePage = new ProfilePage(page);
    const messagePage = new MessagePage(page);
    const message = `Text message ${ran}`;

    await AllureReporter.addParameter('channelName', channelName);
    await AllureReporter.addParameter('channelType', ChannelType.VOICE);

    await AllureReporter.step(`Create new voice channel: ${channelName}`, async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, channelName);
      const isNewChannelPresent = await clanPage.isNewChannelPresent(channelName);
      expect(isNewChannelPresent).toBe(true);
    });

    await AllureReporter.step('Join voice channel', async () => {
      await clanPage.joinVoiceChannel(channelName);
    });

    await AllureReporter.step('Open chat box on channel', async () => {
      await messageHelper.openChatBox();
      await profilePage.sendMessage(message);
    });

    await AllureReporter.step('Veirify message is visible on chat box', async () => {
      const messageSend = await messagePage.isMessageSend();
      expect(messageSend).toBeTruthy();
    });
  });
});
