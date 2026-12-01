import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect } from '@playwright/test';

test.describe('Voice Channel - Raise Hand, View Mode & In-Call Chat Drawer', () => {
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

  test('TC01: User A raises/lowers hand, toggles focus/grid view, and exchanges in-call chat message with User B', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'raise-hand', 'voice-chat'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);
    const unique = Date.now().toString(36).slice(-6);
    const voiceChannelName = `voice-ctrl-${unique}`;
    const chatMessage = `In-call chat ${unique}`;
    const chatReply = `In-call reply ${unique}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step(
      'User A creates clan, voice channel, and invites User B',
      async () => {
        await currentFactory.setupClan(
          ClanSetupHelper.createConfig({
            clanNamePrefix: 'VoiceCtrlTest',
            suiteName: 'Voice Channel Controls',
          }),
          pageA
        );
        await clanPageA.createNewChannel(ChannelType.VOICE, voiceChannelName);
        expect(await clanPageA.isNewChannelPresent(voiceChannelName)).toBe(true);

        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      }
    );

    await AllureReporter.step('Both users join the voice channel', async () => {
      expect(await clanPageA.joinVoiceChannel(voiceChannelName)).toBe(true);
      expect(await clanPageB.joinVoiceChannel(voiceChannelName)).toBe(true);

      await expect(pageA.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
      await expect(pageA.locator('main').getByText(userNameB).first()).toBeVisible({
        timeout: 15000,
      });
    });

    await AllureReporter.step('User A raises and lowers hand', async () => {
      const raiseHandBtn = pageA.getByRole('button', { name: /^Raise Hand$/i });
      await expect(raiseHandBtn).toBeVisible({ timeout: 5000 });
      await raiseHandBtn.click();

      const lowerHandBtn = pageA.getByRole('button', { name: /^Lower Hand$/i });
      await expect(lowerHandBtn).toBeVisible({ timeout: 5000 });
      await lowerHandBtn.click();

      await expect(raiseHandBtn).toBeVisible({ timeout: 5000 });
    });

    await AllureReporter.step('User A toggles between focus view and grid view', async () => {
      const focusViewBtn = pageA.locator('button[title="Switch to focus view"]').first();
      await expect(focusViewBtn).toBeVisible({ timeout: 5000 });
      await focusViewBtn.click();

      const gridViewBtn = pageA.locator('button[title="Switch to grid view"]').first();
      await expect(gridViewBtn).toBeVisible({ timeout: 5000 });
      await gridViewBtn.click();

      await expect(focusViewBtn).toBeVisible({ timeout: 5000 });
    });

    await AllureReporter.step(
      'User A and User B open in-call Chat drawer and exchange message',
      async () => {
        const chatBtnA = pageA.locator('button[title="Chat"]').first();
        const chatBtnB = pageB.locator('button[title="Chat"]').first();
        await expect(chatBtnA).toBeVisible({ timeout: 5000 });
        await expect(chatBtnB).toBeVisible({ timeout: 5000 });

        await chatBtnA.click();
        await chatBtnB.click();

        await expect(pageA.getByText(/Write your thoughts here/i).first()).toBeVisible({
          timeout: 5000,
        });
        await expect(pageB.getByText(/Write your thoughts here/i).first()).toBeVisible({
          timeout: 5000,
        });

        await messageHelperA.sendTextMessage(chatMessage);
        await expect(pageA.getByText(chatMessage)).toBeVisible({ timeout: 10000 });

        await messageHelperB.sendTextMessage(chatReply);
        await expect(pageB.getByText(chatReply)).toBeVisible({ timeout: 10000 });
      }
    );
  });
});
