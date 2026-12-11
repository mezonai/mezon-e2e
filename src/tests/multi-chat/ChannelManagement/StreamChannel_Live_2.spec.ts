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

test.describe('Stream Channel - Publisher & Viewer Controls and Host End Stream', () => {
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

  test('TC01: Publisher toggles mic/camera, viewer switches mute and quality, and host ending stream exits viewer', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['stream', 'controls', 'quality', 'mute'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const unique = Date.now().toString(36).slice(-6);
    const streamChannelName = `live-ctrl-${unique}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step('User A creates clan and invites User B', async () => {
      await currentFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'LiveCtrlTest',
          suiteName: 'Stream Channel Controls',
        }),
        pageA
      );
      await currentFactory.ensureMemberJoined(clanPageA, clanPageB, userNameB);
    });

    await AllureReporter.step('User A creates stream channel and starts live stream', async () => {
      await clanPageA.createNewChannel(ChannelType.STREAM, streamChannelName);
      await clanPageA.openChannelByName(streamChannelName);
      await pageA.getByRole('button', { name: /^Go Live$/i }).click();
      const cameraOnlyBtn = pageA.getByRole('button', { name: /^Camera only$/i });
      await expect(cameraOnlyBtn).toBeVisible({ timeout: 5000 });
      await cameraOnlyBtn.click();

      const endStreamStageBtn = pageA
        .getByRole('button', { name: /End stream/i })
        .filter({ hasText: /End stream/i });
      await expect(endStreamStageBtn).toBeVisible({ timeout: 20000 });
    });

    await AllureReporter.step('Publisher toggles Microphone and Camera states', async () => {
      const micBtn = pageA.getByRole('button', { name: /^Microphone$/i });
      const cameraBtn = pageA.getByRole('button', { name: /^Camera$/i });

      await expect(micBtn).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
      await micBtn.click();
      await expect(micBtn).toHaveAttribute('aria-pressed', 'false', { timeout: 5000 });
      await micBtn.click();
      await expect(micBtn).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });

      await expect(cameraBtn).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
      await cameraBtn.click();
      await expect(cameraBtn).toHaveAttribute('aria-pressed', 'false', { timeout: 5000 });
    });

    await AllureReporter.step(
      'User B joins stream and tests Mute and Quality controls',
      async () => {
        await expect(
          pageA.getByText(/^(?:Connecting|Reconnecting)(?:…|\.\.\.)$/i).first(),
          'The publisher must finish connecting before the viewer joins'
        ).toBeHidden({ timeout: 30000 });
        await clanPageB.openChannelByName(streamChannelName);
        const joinStreamBtn = pageB.getByRole('button', { name: /^Join stream$/i });
        await expect(joinStreamBtn).toBeEnabled({ timeout: 15000 });
        await joinStreamBtn.click();

        const leaveStreamBtn = pageB
          .locator('[data-e2e*="end_call"], button[aria-label="Disconnect"]')
          .first();
        await expect(leaveStreamBtn).toBeVisible({ timeout: 20000 });

        const muteBtn = pageB.getByRole('button', { name: /^Mute$/i });
        if (await muteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await muteBtn.click();
          await expect(pageB.getByRole('button', { name: /^Unmute$/i })).toBeVisible({
            timeout: 5000,
          });
          await pageB.getByRole('button', { name: /^Unmute$/i }).click();
          await expect(pageB.getByRole('button', { name: /^Mute$/i })).toBeVisible({
            timeout: 5000,
          });
        }

        const qualityBtn = pageB.getByRole('button', { name: /^Quality$/i });
        await expect(qualityBtn).toBeVisible({ timeout: 5000 });
        await qualityBtn.click();

        const highOption = pageB.getByRole('menuitemradio', { name: /^High$/i });
        await expect(highOption).toBeVisible({ timeout: 5000 });
        await highOption.click();
        await expect(qualityBtn).toContainText(/High/i, { timeout: 5000 });
      }
    );

    await AllureReporter.step(
      'Host ends stream while viewer is watching and viewer exits stage',
      async () => {
        await pageA
          .getByRole('button', { name: /End stream/i })
          .filter({ hasText: /End stream/i })
          .click();

        await expect(pageA.getByRole('button', { name: /^Go Live$/i })).toBeVisible({
          timeout: 15000,
        });
        await expect(pageB.getByText(/No one is currently in stream/i)).toBeVisible({
          timeout: 15000,
        });
      }
    );
  });
});
