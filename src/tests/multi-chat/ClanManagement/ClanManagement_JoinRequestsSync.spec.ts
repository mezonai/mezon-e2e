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

test.describe('Clan Management - Join Requests Approval Flow', () => {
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

  test('TC01: User A enables request-approval join mode, User B requests to join via invite, and User A approves', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when a clan owner enables "Request to join, owner approves" in Clan Settings -> Join Requests, an invited user submits a pending join request instead of joining immediately, and joins the clan once the owner approves the request.
    `);
    await AllureReporter.addLabels({
      tag: ['clan-management', 'join-requests', 'approval', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();

    try {
      await AllureReporter.step(
        'User A creates clan and enables Request Approval mode',
        async () => {
          await clanFactory.setupClan(
            ClanSetupHelper.createConfig({
              clanNamePrefix: 'JoinReqTest',
              suiteName: 'Clan Management - Join Requests',
              reuseClan: false,
            }),
            pageA
          );
          await clanPageA.openClanSettings();

          const joinRequestsTab = pageA.getByText(/^Join Requests$/i).first();
          await expect(joinRequestsTab).toBeVisible({ timeout: 5000 });
          await joinRequestsTab.click();

          const requestRadio = pageA.locator('input[name="clan-join-mode"]').nth(1);
          await expect(requestRadio).toBeVisible({ timeout: 5000 });
          await requestRadio.click({ force: true });
          await expect(requestRadio).toBeChecked({ timeout: 5000 });
          const saveChanges = pageA.getByRole('button', { name: /^Save Changes$/i });
          await expect(saveChanges).toBeEnabled({ timeout: 5000 });
          await saveChanges.click();
          await expect(saveChanges).toBeHidden({ timeout: 15000 });

          await clanPageA.closeSettingsClan();
        }
      );

      let inviteUrl = '';
      await AllureReporter.step(
        'User A generates invite link and User B submits a join request',
        async () => {
          await clanPageA.clickButtonInvitePeopleFromMenu();
          inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
          expect(inviteUrl).toBeTruthy();

          await pageB.goto(inviteUrl, { waitUntil: 'domcontentloaded' });
          const acceptBtn = pageB.locator('[data-e2e="acceptModal-button-acceptInvite"]').first();
          await expect(acceptBtn).toBeVisible({ timeout: 10000 });
          await acceptBtn.click();

          await expect(pageB.getByText(/Join request sent/i).first()).toBeVisible({
            timeout: 10000,
          });
          const backBtn = pageB.locator('button:has-text("Back to Mezon")').first();
          await expect(backBtn).toBeVisible({ timeout: 10000 });
          await backBtn.click();
        }
      );

      await AllureReporter.step(
        'User A approves User B join request in Clan Settings and User B sees the clan',
        async () => {
          await clanPageA.openClanSettings();
          const joinRequestsTab = pageA.getByText(/^Join Requests$/i).first();
          await expect(joinRequestsTab).toBeVisible({ timeout: 5000 });
          await joinRequestsTab.click();

          const refreshBtn = pageA.getByRole('button', { name: /^Refresh$/i }).first();
          if (await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
            await refreshBtn.click();
          }

          await expect(pageA.getByText(userNameB).first()).toBeVisible({ timeout: 10000 });
          const approveBtn = pageA.getByRole('button', { name: /^Approve$/i }).first();
          await expect(approveBtn).toBeVisible({ timeout: 5000 });
          await approveBtn.click();

          await expect(pageA.getByText(userNameB))
            .toBeHidden({ timeout: 10000 })
            .catch(() => {});
          await clanPageA.closeSettingsClan();

          const clanItemOnB = pageB
            .locator(
              `[data-e2e="clan_page-side_bar-clan_item"][title*="${clanFactory.getClanName()}"], [data-e2e="clan_page-side_bar-clan_item"][aria-label*="${clanFactory.getClanName()}"]`
            )
            .first();
          await expect(clanItemOnB).toBeVisible({ timeout: 15000 });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
