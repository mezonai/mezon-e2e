import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ChannelSettingPage } from '@/pages/ChannelSettingPage';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { ChannelStatus, ChannelType } from '@/types/clan-page.types';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import type { Page } from '@playwright/test';

const ownerAccount = AccountCredentials.accountKien4;
const memberAccount = AccountCredentials.accountKien5;
const [, memberUsername] = getUsernamesFromEmails([ownerAccount.email, memberAccount.email]);
const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

test.describe('Private voice channel - join waiting room', () => {
  test.beforeEach(async ({ dual }) => {
    await setupDualUsersSequentially(dual, ownerAccount, memberAccount, friendsUrl);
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

  async function preparePrivateVoiceRoom(dual: { pageA: Page; pageB: Page }) {
    const { pageA, pageB } = dual;
    const ownerClan = new ClanPage(pageA);
    const memberClan = new ClanPage(pageB);
    const channelSettings = new ChannelSettingPage(pageA);
    const clanFactory = new ClanFactory();
    const channelName = `wait-${Date.now().toString(36)}`;

    try {
      await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
      await clanFactory.ensureMemberJoined(ownerClan, memberClan, memberUsername);
      await ownerClan.createNewChannel(ChannelType.VOICE, channelName, ChannelStatus.PRIVATE);

      await ownerClan.openChannelSettings(channelName);
      await channelSettings.openPermissionsTab();
      await channelSettings.openAddMembersRolesModal();
      await channelSettings.addMembersAndRolesForPrivateChannel(undefined, memberUsername);
      await ownerClan.closeSettingsChannel();
      await memberClan.verifyChannelVisibility(channelName, true);

      return { clanFactory, ownerClan, memberClan, channelName, pageA, pageB };
    } catch (error) {
      await clanFactory.cleanupClan(pageA).catch(() => {});
      throw error;
    }
  }

  test('member waits for owner approval and is admitted into the voice channel', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const { clanFactory, ownerClan, memberClan, channelName } = await preparePrivateVoiceRoom(dual);

    try {
      await pageA.evaluate(() => {
        const w = window as unknown as {
          __voiceChimes?: Array<{ src: string; volume: number }>;
          __voiceChimePatched?: boolean;
        };
        if (w.__voiceChimePatched) return;
        w.__voiceChimePatched = true;
        w.__voiceChimes = [];
        const origPlay = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
          w.__voiceChimes?.push({ src: this.src || '', volume: this.volume });
          return origPlay.apply(this).catch(() => {});
        };
      });

      expect(await ownerClan.joinVoiceChannel(channelName)).toBe(true);

      const memberChannel = pageB
        .locator('a[href*="/channels/"]')
        .filter({ hasText: channelName })
        .first();
      await expect(memberChannel).toBeVisible({ timeout: 10000 });
      await memberChannel.click();
      await memberClan.verifyVoiceChannelScreenVisible(channelName);
      await memberClan.selector.screen.voiceRoom.joinButton.click();

      await expect(pageB.getByText(/Waiting for admission/i)).toBeVisible({ timeout: 15000 });
      const request = pageA.getByText(/Wants to join this voice channel/i).last();
      await expect(request).toBeVisible({ timeout: 15000 });

      // PR #14372: owner receives notification chime when someone asks to join the voice room
      await expect
        .poll(
          async () =>
            pageA.evaluate(() => {
              const chimes =
                (window as unknown as { __voiceChimes?: Array<{ src: string; volume: number }> })
                  .__voiceChimes || [];
              return chimes.some(
                c => c.src.includes('noti-linux.mp3') && Math.abs(c.volume - 0.5) < 0.01
              );
            }),
          { timeout: 10000 }
        )
        .toBe(true);
      await pageA
        .getByRole('button', { name: /^Admit$/i })
        .last()
        .click();

      await expect(pageB.locator('[data-e2e*="control_bar"]')).toBeVisible({ timeout: 30000 });
      await expect(pageA.getByText(/Wants to join this voice channel/i)).toHaveCount(0);
    } finally {
      await memberClan.leaveVoiceChannel(channelName).catch(() => false);
      await ownerClan.leaveVoiceChannel(channelName).catch(() => false);
      await clanFactory.cleanupClan(pageA);
    }
  });

  test('declined request leaves the member outside the voice channel', async ({ dual }) => {
    const { pageA, pageB } = dual;
    const { clanFactory, ownerClan, memberClan, channelName } = await preparePrivateVoiceRoom(dual);

    try {
      expect(await ownerClan.joinVoiceChannel(channelName)).toBe(true);

      const memberChannel = pageB
        .locator('a[href*="/channels/"]')
        .filter({ hasText: channelName })
        .first();
      await expect(memberChannel).toBeVisible({ timeout: 10000 });
      await memberChannel.click();
      await memberClan.verifyVoiceChannelScreenVisible(channelName);
      await memberClan.selector.screen.voiceRoom.joinButton.click();

      await expect(pageB.getByText(/Waiting for admission/i)).toBeVisible({ timeout: 15000 });
      await expect(pageA.getByText(/Wants to join this voice channel/i).last()).toBeVisible({
        timeout: 15000,
      });
      await pageA
        .getByRole('button', { name: /^Decline$/i })
        .last()
        .click();

      await expect(pageB.getByText(/request to join.*declined/i)).toBeVisible({ timeout: 10000 });
      await expect(pageB.locator('[data-e2e*="control_bar"]')).toHaveCount(0);
      await expect(pageA.getByText(/Wants to join this voice channel/i)).toHaveCount(0);
    } finally {
      await memberClan.leaveVoiceChannel(channelName).catch(() => false);
      await ownerClan.leaveVoiceChannel(channelName).catch(() => false);
      await clanFactory.cleanupClan(pageA);
    }
  });

  test('canceling a waiting request removes it from the owner queue', async ({ dual }) => {
    const { pageA, pageB } = dual;
    const { clanFactory, ownerClan, memberClan, channelName } = await preparePrivateVoiceRoom(dual);

    try {
      expect(await ownerClan.joinVoiceChannel(channelName)).toBe(true);

      const memberChannel = pageB
        .locator('a[href*="/channels/"]')
        .filter({ hasText: channelName })
        .first();
      await expect(memberChannel).toBeVisible({ timeout: 10000 });
      await memberChannel.click();
      await memberClan.verifyVoiceChannelScreenVisible(channelName);
      await memberClan.selector.screen.voiceRoom.joinButton.click();

      await expect(pageB.getByText(/Waiting for admission/i)).toBeVisible({ timeout: 15000 });
      await expect(pageA.getByText(/Wants to join this voice channel/i).last()).toBeVisible({
        timeout: 15000,
      });
      await pageB.getByRole('button', { name: /^Cancel$/i }).click();

      await expect(pageB.getByText(/Waiting for admission/i)).toBeHidden({ timeout: 5000 });
      await expect(pageA.getByText(/Wants to join this voice channel/i)).toHaveCount(0, {
        timeout: 10000,
      });
    } finally {
      await memberClan.leaveVoiceChannel(channelName).catch(() => false);
      await ownerClan.leaveVoiceChannel(channelName).catch(() => false);
      await clanFactory.cleanupClan(pageA);
    }
  });

  test('waiting request times out after ten minutes and is cleared from both clients', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const { clanFactory, ownerClan, memberClan, channelName } = await preparePrivateVoiceRoom(dual);

    try {
      // Install the fake timers before either voice client mounts its waiting-room timers.
      await pageA.clock.install();
      await pageB.clock.install();
      expect(await ownerClan.joinVoiceChannel(channelName)).toBe(true);

      const memberChannel = pageB
        .locator('a[href*="/channels/"]')
        .filter({ hasText: channelName })
        .first();
      await expect(memberChannel).toBeVisible({ timeout: 10000 });
      await memberChannel.click();
      await memberClan.verifyVoiceChannelScreenVisible(channelName);
      await memberClan.selector.screen.voiceRoom.joinButton.click();

      await expect(pageB.getByText(/Waiting for admission/i)).toBeVisible({ timeout: 15000 });
      await expect(pageA.getByText(/Wants to join this voice channel/i).last()).toBeVisible({
        timeout: 15000,
      });

      await Promise.all([pageA.clock.fastForward(600_001), pageB.clock.fastForward(600_001)]);
      await expect(pageB.getByText(/Waiting for admission/i)).toBeHidden({ timeout: 5000 });
      await expect(pageB.getByText(/request to join the voice channel timed out/i)).toBeVisible({
        timeout: 5000,
      });
      await expect(pageA.getByText(/Wants to join this voice channel/i)).toHaveCount(0, {
        timeout: 5000,
      });
    } finally {
      await memberClan.leaveVoiceChannel(channelName).catch(() => false);
      await ownerClan.leaveVoiceChannel(channelName).catch(() => false);
      await clanFactory.cleanupClan(pageA);
    }
  });
});
