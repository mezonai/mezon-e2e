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

test.describe('Stream Channel - Live Publisher, Viewer Join & Live Comments', () => {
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

  test('TC01: User A goes live in stream channel, User B joins, exchanges live comments, and both end/leave stream', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['stream', 'go-live', 'live-comments'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const unique = Date.now().toString(36).slice(-6);
    const streamChannelName = `live-stream-${unique}`;
    const commentText = `Hello live stream ${unique}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step('User A creates clan and invites User B', async () => {
      await currentFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'LiveStreamTest',
          suiteName: 'Stream Channel Live',
        }),
        pageA
      );
      await currentFactory.ensureMemberJoined(clanPageA, clanPageB, userNameB);
    });

    await AllureReporter.step('User A creates and opens a Stream channel', async () => {
      await clanPageA.createNewChannel(ChannelType.STREAM, streamChannelName);
      await clanPageA.openChannelByName(streamChannelName);
      await expect(pageA.getByText(/No one is currently in stream/i)).toBeVisible({
        timeout: 10000,
      });
      await expect(pageA.getByRole('button', { name: /^Go Live$/i })).toBeVisible({
        timeout: 10000,
      });
    });

    await AllureReporter.step('User A starts live stream via Go Live modal', async () => {
      await pageA.getByRole('button', { name: /^Go Live$/i }).click();
      const cameraOnlyBtn = pageA.getByRole('button', { name: /^Camera only$/i });
      await expect(cameraOnlyBtn).toBeVisible({ timeout: 5000 });
      await cameraOnlyBtn.click();

      const endStreamStageBtn = pageA
        .getByRole('button', { name: /End stream/i })
        .filter({ hasText: /End stream/i });
      await expect(endStreamStageBtn).toBeVisible({
        timeout: 20000,
      });
      await expect(pageA.getByRole('button', { name: /^Microphone$/i })).toBeVisible({
        timeout: 5000,
      });
      await expect(pageA.getByRole('button', { name: /^Camera$/i })).toBeVisible({
        timeout: 5000,
      });
    });

    await AllureReporter.step(
      'User B opens the stream channel and joins the live stream',
      async () => {
        await expect(
          pageA.getByText(/^(?:Connecting|Reconnecting)(?:…|\.\.\.)$/i).first(),
          'The publisher must finish connecting before the viewer joins'
        ).toBeHidden({ timeout: 30000 });
        await clanPageB.openChannelByName(streamChannelName);
        const joinStreamBtn = pageB.getByRole('button', { name: /^Join stream$/i });
        await expect(joinStreamBtn).toBeVisible({ timeout: 15000 });
        if (!(await joinStreamBtn.isEnabled().catch(() => false))) {
          await pageB.waitForTimeout(3000);
          if (!(await joinStreamBtn.isEnabled().catch(() => false))) {
            await pageB.reload({ waitUntil: 'domcontentloaded' });
            await clanPageB.openChannelByName(streamChannelName);
          }
        }
        await expect(joinStreamBtn).toBeEnabled({ timeout: 20000 });
        await joinStreamBtn.click();

        const leaveStreamBtn = pageB
          .locator('[data-e2e*="end_call"], button[aria-label="Disconnect"]')
          .first();
        await expect(leaveStreamBtn).toBeVisible({ timeout: 20000 });
      }
    );

    await AllureReporter.step('User B sends a live comment and both users see it', async () => {
      const commentToggleB = pageB
        .locator('button[aria-label="Comment"], button[aria-label="Show floating comments"]')
        .first();
      await expect(commentToggleB).toBeVisible({ timeout: 10000 });
      await commentToggleB.click();

      const commentInputB = pageB.getByPlaceholder('Write a comment…');
      await expect(commentInputB).toBeVisible({ timeout: 5000 });
      await commentInputB.fill(commentText);
      await commentInputB.press('Enter');

      await expect(pageB.getByText(commentText)).toBeVisible({ timeout: 10000 });
      await expect(pageA.getByText(commentText)).toBeVisible({ timeout: 10000 });
    });

    await AllureReporter.step('User B leaves stream and User A ends stream', async () => {
      const leaveStreamBtn = pageB
        .locator('[data-e2e*="end_call"], button[aria-label="Disconnect"]')
        .first();
      await leaveStreamBtn.click();
      await expect(pageB.getByRole('button', { name: /^Join stream$/i })).toBeVisible({
        timeout: 10000,
      });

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
    });
  });
});
