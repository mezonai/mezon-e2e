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

test.describe('Clan Management - Realtime Role Rename Sync', () => {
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

  test('TC01: User A renames an assigned role and User B sees the updated role name in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User A creates a role, assigns it to User B, and renames the role, User B sees the updated role name on their short profile in realtime.
    `);
    await AllureReporter.addLabels({ tag: ['clan-management', 'role', 'rename', 'realtime-sync'] });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-5);
    const origRole = `RoleOld_${unique}`;
    const updatedRole = `RoleNew_${unique}`;

    try {
      await AllureReporter.step('User A creates clan and creates initial role', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.memberManagement, pageA);
        await clanPageA.openRoleSettingsPage();
        await clanPageA.addNewRoleWithColorOnClan(origRole);
      });

      await AllureReporter.step(
        'User A invites User B and assigns the role to User B',
        async () => {
          await clanPageA.clickButtonInvitePeopleFromMenu();
          const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
          await clanPageB.joinClanByUrlInvite(inviteUrl);

          await clanPageA.openMemberList();
          const memberItemA = await clanPageA.getMemberItemIn2ndSideBarbyUsername(userNameB);
          await memberItemA.click();
          await clanPageA.openPopoverRole();
          await clanPageA.addRoleFromShortProfile(origRole);
          await pageA.keyboard.press('Escape');
        }
      );

      await AllureReporter.step(
        'User A renames the role and User B sees the updated role name in short profile',
        async () => {
          await clanPageA.openClanSettings();
          await clanPageA.updateRoleName(origRole, updatedRole);
          await clanPageA.closeSettingsClan();

          await clanPageB.openMemberList();
          const memberItemB = await clanPageB.getMemberItemIn2ndSideBarbyUsername(userNameB);
          await memberItemB.click();
          await expect(pageB.getByText(updatedRole).first()).toBeVisible({ timeout: 15000 });
          await pageB.keyboard.press('Escape');
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
