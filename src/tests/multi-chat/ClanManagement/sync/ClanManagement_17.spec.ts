import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanMenuPanel } from '@/pages/Clan/ClanMenuPanel';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';

test.describe('Clan Management - Realtime Category Creation & Rename Sync', () => {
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

  test('TC01: User A creates and renames a category and User B sees both updates in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const menuPanelA = new ClanMenuPanel(pageA);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when Clan Owner (User A) creates a category and renames it, User B observes both the new category and the renamed category on the clan sidebar in realtime.
    `);

    await AllureReporter.addLabels({
      tag: ['clan-management', 'category', 'realtime-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const suffix = Date.now().toString(36).slice(-6);
    const initialCategory = `cat-sync-${suffix}`;
    const renamedCategory = `cat-renamed-${suffix}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.clanManagement, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      await AllureReporter.step(
        `User A creates category "${initialCategory}" and User B sees it in realtime`,
        async () => {
          await menuPanelA.createCategory(initialCategory);
          const categoryB = clanPageB.selector.sidebar.categoryName
            .filter({ hasText: new RegExp(initialCategory, 'i') })
            .first();
          await expect(categoryB).toBeVisible({ timeout: 15000 });
        }
      );

      await AllureReporter.step(
        `User A renames category to "${renamedCategory}" and User B sees the new name in realtime`,
        async () => {
          await clanPageA.editCategoryName(initialCategory, renamedCategory);
          const renamedCategoryB = clanPageB.selector.sidebar.categoryName
            .filter({ hasText: new RegExp(renamedCategory, 'i') })
            .first();
          await expect(renamedCategoryB).toBeVisible({ timeout: 15000 });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
