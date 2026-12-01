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

test.describe('Clan Management - Realtime Event RSVP Sync', () => {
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

  test('TC01: User B marks Interested on User A event and User A sees the updated RSVP count in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User B clicks Interested on a Clan Event created by User A, the Interested count updates for both User B and User A in realtime.
    `);

    await AllureReporter.addLabels({
      tag: ['clan-management', 'events', 'rsvp', 'realtime-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const locationName = `rsvp-loc-${unique}`;

    try {
      await AllureReporter.step(
        'User A creates clan, invites User B, and creates event',
        async () => {
          await clanFactory.setupClan(ClanSetupHelper.configs.clanManagement, pageA);
          await clanPageA.clickButtonInvitePeopleFromMenu();
          const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
          await clanPageB.joinClanByUrlInvite(inviteUrl);

          await clanPageA.addDataOnLocationTab(EventType.LOCATION, locationName, ClanStatus.PUBLIC);
          await clanPageA.addDataOnEventInfoTab();
          await clanPageA.clickCreateEventButton();
          await clanPageA.closeEventManagementModal();
        }
      );

      let expectedCount = 0;
      await AllureReporter.step('User B opens event management and marks Interested', async () => {
        await clanPageB.openEventManagementModal();
        const beforeCount = await clanPageB.getInterestedCountFromCard();
        const interestedBtn = pageB.getByRole('button', { name: /^Interested$/i }).last();
        await expect(interestedBtn).toBeVisible({ timeout: 5000 });
        await interestedBtn.click();
        await expect
          .poll(async () => await clanPageB.getInterestedCountFromCard(), { timeout: 10000 })
          .toBe(beforeCount + 1);
        expectedCount = beforeCount + 1;
        await clanPageB.closeEventManagementModal();
      });

      await AllureReporter.step(
        'User A opens event management and sees updated Interested count',
        async () => {
          await clanPageA.openEventManagementModal();
          await expect
            .poll(async () => await clanPageA.getInterestedCountFromCard(), {
              timeout: 15000,
            })
            .toBe(expectedCount);
          await clanPageA.closeEventManagementModal();
        }
      );
    } finally {
      await pageA.keyboard.press('Escape').catch(() => {});
      await clanFactory.cleanupClan(pageA);
    }
  });
});
