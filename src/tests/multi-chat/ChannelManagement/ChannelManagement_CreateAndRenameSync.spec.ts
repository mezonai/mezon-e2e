import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ChannelSettingPage } from '@/pages/ChannelSettingPage';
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

test.describe('Channel Management - Realtime Channel Creation & Rename Sync', () => {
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

  test('TC01: User A creates and renames a text channel and User B sees both updates in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;

    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const channelSettingPageA = new ChannelSettingPage(pageA);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when Clan Owner (User A) creates a new text channel and later renames it in Channel Settings, User B observes both the creation and rename in the sidebar in realtime without reloading.

      **Test Steps:**
      1. User A and User B establish mutual friendship
      2. User A creates a clan and invites User B to join
      3. User A creates a new text channel while User B is in the clan
      4. User B verifies the newly created channel appears in realtime
      5. User A renames the channel via Channel Settings Overview
      6. User B verifies the renamed channel replaces the old name in realtime
    `);

    await AllureReporter.addLabels({
      tag: ['channel-management', 'channel-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const suffix = Date.now().toString(36);
    const initialChannelName = `sync-ch-${suffix}`;
    const renamedChannelName = `renamed-ch-${suffix}`;
    const topicText = `Updated topic ${suffix}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelManagement, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      await AllureReporter.step(
        `User A creates channel "${initialChannelName}" and User B sees it in realtime`,
        async () => {
          await clanPageA.createNewChannel(ChannelType.TEXT, initialChannelName);
          expect(await clanPageA.isNewChannelPresent(initialChannelName)).toBe(true);
          await clanPageB.verifyChannelVisibility(initialChannelName, true);
        }
      );

      await AllureReporter.step(
        `User A renames channel to "${renamedChannelName}" and User B sees the rename in realtime`,
        async () => {
          await clanPageA.openChannelSettings(initialChannelName);
          await channelSettingPageA.updateOverview(renamedChannelName, topicText);
          await channelSettingPageA.closeChannelSettings();

          await clanPageB.verifyChannelVisibility(renamedChannelName, true);
          await clanPageB.verifyChannelVisibility(initialChannelName, false);
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
