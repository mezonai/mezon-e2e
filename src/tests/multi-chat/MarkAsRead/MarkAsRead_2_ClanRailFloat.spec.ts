import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { test } from '@/fixtures/dual.fixture';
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
import { expect } from '@playwright/test';

test.describe('Mark As Read - Clan Rail Unread Badge & Float Scroll', () => {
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

  test('TC01: Clan rail displays unread badge for User B when User A sends message while User B is on Friends', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['mark-as-read', 'clan-rail'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step('User A creates clan and invites User B', async () => {
      await currentFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'UnreadRailTest',
          suiteName: 'Mark As Read - Clan Rail',
        }),
        pageA
      );
      await clanPageA.clickButtonInvitePeopleFromMenu();
      const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
      await clanPageB.joinClanByUrlInvite(inviteUrl);
    });

    const clanName = currentFactory.getClanName();

    await AllureReporter.step(
      'User B navigates to Friends and User A mentions User B in clan',
      async () => {
        await pageB.goto(directFriendsUrl, { waitUntil: 'domcontentloaded' });
        await pageB.waitForTimeout(1000);
        await messageHelperA.mentionUserAndSend(`@${userNameB}`, [userNameB]);
      }
    );

    await AllureReporter.step(
      'Verify unread badge appears on clan item in User B clan rail',
      async () => {
        const clanItem = pageB
          .locator(`[data-e2e="clan_page-side_bar-clan_item"][title*="${clanName}"]`)
          .first();
        await expect(clanItem).toBeVisible({ timeout: 10000 });
        const unreadBadge = clanItem
          .locator('div[class*="bg-colorDanger"], span[class*="bg-red"], div:has-text("1")')
          .first();
        await expect(unreadBadge).toBeVisible({ timeout: 10000 });
      }
    );
  });
});
