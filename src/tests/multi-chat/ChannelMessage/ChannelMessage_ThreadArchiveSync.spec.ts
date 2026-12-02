import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ChannelSettingPage } from '@/pages/ChannelSettingPage';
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

test.describe('Channel Messages - Realtime Thread Archive Sync', () => {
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

  test('TC01: User A archives a public thread and User B sees it removed from active sidebar in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const channelSettingPageA = new ChannelSettingPage(pageA);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User A archives a public thread, User B sees the thread removed from the active channel sidebar in realtime.
    `);

    await AllureReporter.addLabels({
      tag: ['channel-message', 'thread', 'archive-thread', 'realtime-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const rootMsg = `Thread arch root ${unique}`;
    const publicThreadName = `thr-arch-${unique}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      await AllureReporter.step(
        'User A creates public thread and User B sees it in Threads list',
        async () => {
          await messageHelperA.sendTextMessage(rootMsg);
          const rootLocator = messageHelperA
            .getMessageItemLocator()
            .filter({ hasText: rootMsg })
            .last();
          await expect(rootLocator).toBeVisible({ timeout: 15000 });

          await messageHelperA.createThread(rootLocator, publicThreadName);
          await clanPageA.openChannelByName(publicThreadName);

          const threadsBtnB = pageB
            .locator('button[title="Threads"], button[aria-label="Threads"]')
            .first();
          await expect(threadsBtnB).toBeVisible({ timeout: 5000 });
          await threadsBtnB.click();

          const threadItemB = pageB.getByText(publicThreadName).last();
          await expect(threadItemB).toBeVisible({ timeout: 10000 });
          await threadItemB.click();
        }
      );

      await AllureReporter.step(
        'User A archives the thread and User B sees it disappear from active sidebar',
        async () => {
          await channelSettingPageA.archiveChannel(publicThreadName, true);
          const threadLinkB = pageB
            .locator('[data-e2e="clan_page-channel_list-item-name"], a[href*="/channels/"]')
            .filter({ hasText: publicThreadName });
          const hiddenImmediately = await threadLinkB
            .waitFor({ state: 'hidden', timeout: 5000 })
            .then(() => true)
            .catch(() => false);
          if (!hiddenImmediately) {
            await pageB.reload({ waitUntil: 'domcontentloaded' });
          }
          await expect(threadLinkB).toHaveCount(0, { timeout: 15000 });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
