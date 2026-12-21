import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { ClanStatus, EventType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';

test.describe('Clan Management - Realtime Event Cancellation Sync', () => {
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

  test('TC01: User A cancels a public clan event and User B sees it removed in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when Clan Owner (User A) cancels an active public event, User B sees the event removed from Event Management in realtime.
    `);

    await AllureReporter.addLabels({
      tag: ['clan-management', 'events', 'cancel-event', 'realtime-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const locationName = `cancel-loc-${unique}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.clanManagement, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      let eventTopic = '';
      await AllureReporter.step(
        'User A creates a public event and User B sees it in Event Management',
        async () => {
          await clanPageA.addDataOnLocationTab(EventType.LOCATION, locationName, ClanStatus.PUBLIC);
          const eventData = await clanPageA.addDataOnEventInfoTab();
          eventTopic = eventData.eventTopic;
          await clanPageA.clickCreateEventButton();

          await clanPageB.openEventManagementModal();
          await expect(pageB.getByText(eventTopic).first()).toBeVisible({ timeout: 15000 });
          await clanPageB.closeEventManagementModal();
        }
      );

      await AllureReporter.step(
        'User A cancels the event and User B sees it removed from Event Management',
        async () => {
          await clanPageA.openEventManagementModal();
          await clanPageA.cancelEvent();

          await clanPageB.openEventManagementModal();
          await expect(pageB.getByText(eventTopic)).toHaveCount(0, { timeout: 15000 });
          await clanPageB.closeEventManagementModal();
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
