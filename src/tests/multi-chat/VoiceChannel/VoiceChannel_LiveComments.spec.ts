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
import { expect } from '@playwright/test';

test.describe('Voice Channel - Live Floating Comments', () => {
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

  test('TC01: User A and User B exchange live floating comments in a Voice channel and toggle visibility', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'live-comments'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const unique = Date.now().toString(36).slice(-6);
    const voiceChannelName = `voice-cmt-${unique}`;
    const commentA = `Voice hello ${unique}`;
    const commentB = `Voice reply ${unique}`;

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
            clanNamePrefix: 'VoiceCmtTest',
            suiteName: 'Voice Channel Live Comments',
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
      const joinedA = await clanPageA.joinVoiceChannel(voiceChannelName);
      expect(joinedA).toBe(true);

      const joinedB = await clanPageB.joinVoiceChannel(voiceChannelName);
      expect(joinedB).toBe(true);

      await expect(pageA.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
      await expect(pageA.locator('main').getByText(userNameB).first()).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.locator('main').getByText(userNameA).first()).toBeVisible({
        timeout: 15000,
      });
      await pageB.waitForTimeout(1000);
    });

    await AllureReporter.step(
      'User A sends a live comment and toggles Hide/Show floating comments',
      async () => {
        const commentBtnA = pageA
          .locator('button[aria-label="Comment"], button[aria-label="Show floating comments"]')
          .first();
        await expect(commentBtnA).toBeVisible({ timeout: 10000 });
        await commentBtnA.click();

        const inputA = pageA.getByPlaceholder('Write a comment…');
        await expect(inputA).toBeVisible({ timeout: 5000 });
        await inputA.fill(commentA);
        await inputA.press('Enter');

        await expect(pageA.getByText(commentA)).toBeVisible({ timeout: 10000 });

        const hideBtnA = pageA.getByRole('button', { name: /Hide floating comments/i });
        await expect(hideBtnA).toBeVisible({ timeout: 5000 });
        await hideBtnA.click();
        await expect(pageA.getByText(commentA)).toBeHidden({ timeout: 5000 });

        const showBtnA = pageA.getByRole('button', { name: /Show floating comments/i });
        await expect(showBtnA).toBeVisible({ timeout: 5000 });
        await showBtnA.click();
        await expect(pageA.getByText(commentA)).toBeVisible({ timeout: 5000 });
      }
    );

    await AllureReporter.step('User B opens Comment input and sends a live comment', async () => {
      const commentBtnB = pageB
        .locator('button[aria-label="Comment"], button[aria-label="Show floating comments"]')
        .first();
      await expect(commentBtnB).toBeVisible({ timeout: 5000 });
      await commentBtnB.click();

      const inputB = pageB.getByPlaceholder('Write a comment…');
      await expect(inputB).toBeVisible({ timeout: 5000 });
      await inputB.fill(commentB);
      await inputB.press('Enter');

      await expect(pageB.getByText(commentB)).toBeVisible({ timeout: 10000 });
    });
  });
});
