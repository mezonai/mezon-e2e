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

test.describe('Clan Management - Realtime Ban & Unban Sync', () => {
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

  test('TC01: User A bans User B from channel, verifies User B is blocked, then unbans User B and restores messaging', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperB = new MessageTestHelpers(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that banning a member blocks them from sending messages in the channel, and unbanning them restores their ability to send messages in realtime.
    `);

    await AllureReporter.addLabels({
      tag: ['clan-management', 'ban-user', 'unban-user', 'realtime-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const restoredMsg = `Unbanned msg ${unique}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
        await clanPageB.openChannelByName('general');
      });

      await AllureReporter.step('User A bans User B and User B sees banned state', async () => {
        await clanPageA.openMemberList();
        await clanPageA.unbanUserByName(userNameB).catch(() => {});
        await clanPageA.banUserByName(userNameB);
        expect(await clanPageB.isBannedItemVisible(false)).toBe(true);
      });

      await AllureReporter.step(
        'User A unbans User B and User B can send a message in realtime',
        async () => {
          await clanPageA.unbanUserByName(userNameB);
          await expect
            .poll(async () => await clanPageB.isBannedItemVisible(false).catch(() => false), {
              timeout: 15000,
            })
            .toBe(false);

          await messageHelperB.sendTextMessage(restoredMsg);
          await expect(pageA.getByText(restoredMsg).last()).toBeVisible({ timeout: 15000 });
        }
      );
    } finally {
      await clanPageA.unbanUserByName(userNameB).catch(() => {});
      await clanFactory.cleanupClan(pageA);
    }
  });
});
