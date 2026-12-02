import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Clan Management - Realtime Clan Nickname Sync', () => {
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

  test('TC01: User B updates Clan Nickname and User A sees the nickname in channel messages in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const profilePageB = new ProfilePage(pageB);
    const messageHelperB = new MessageTestHelpers(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User B sets a Clan Nickname in User Settings -> Profiles -> Clan Profile, User A sees User B's updated Clan Nickname on messages in that clan.
    `);

    await AllureReporter.addLabels({
      tag: ['clan-management', 'clan-profile', 'nickname', 'realtime-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const clanNickname = `Nick_${unique}`;
    const msgText = `Nick msg ${unique}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
        await clanPageB.openChannelByName('general');
      });

      await AllureReporter.step(
        'User B sets a Clan Nickname in Clan Profile settings',
        async () => {
          await profilePageB.updateClanNickname(clanNickname);
          await profilePageB.saveChangesClanProfile();
          await pageB.keyboard.press('Escape');
        }
      );

      await AllureReporter.step(
        'User B sends a channel message and User A sees the Clan Nickname',
        async () => {
          await messageHelperB.sendTextMessage(msgText);
          await expect(pageA.getByText(msgText).last()).toBeVisible({ timeout: 15000 });
          await expect(pageA.getByText(clanNickname).last()).toBeVisible({ timeout: 15000 });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
