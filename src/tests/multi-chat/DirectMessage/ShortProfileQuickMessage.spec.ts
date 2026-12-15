import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersInParallel } from '@/utils/dualTestHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect } from '@playwright/test';

test.describe('Direct Messages - Short Profile Quick Message (PR #14359)', () => {
  const accountA = AccountCredentials['account2-3'];
  const accountB = AccountCredentials['account2-4'];
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ dual }) => {
    await setupDualUsersInParallel(dual, accountA, accountB, directFriendsUrl);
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

  test('TC01: User B opens Short Profile from User A message in channel and sends quick DM (PR #14359)', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['short-profile', 'direct-message', 'pr-14359'] });

    const { pageA, pageB } = dual;
    const clanFactory = new ClanFactory();
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    await AllureReporter.step('User A creates clan and invites User B', async () => {
      await clanFactory.setupClan(ClanSetupHelper.configs.clanManagement, pageA);
      await clanPageA.clickButtonInvitePeopleFromMenu();
      const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
      await clanPageB.joinClanByUrlInvite(inviteUrl);
    });

    const channelMessage = `AuthorMsg_${Date.now().toString(36)}`;
    await AllureReporter.step('User A sends a message in general', async () => {
      await clanPageA.openChannelByName('general');
      await messageHelperA.sendTextMessage(channelMessage);
    });

    const quickDmText = `QuickShortProfileDM_${Date.now().toString(36)}`;
    await AllureReporter.step(
      'User B clicks User A message author to open Short Profile and sends quick DM',
      async () => {
        await clanPageB.openChannelByName('general');
        const msgItem = pageB
          .locator(generateE2eSelector('message.item'))
          .filter({ hasText: channelMessage })
          .last();
        await expect(msgItem).toBeVisible({ timeout: 15000 });

        const authorTrigger = msgItem
          .locator(generateE2eSelector('base_profile.display_name'))
          .or(msgItem.getByText(userNameA))
          .first();
        await authorTrigger.click();

        const shortProfileInput = pageB
          .locator(generateE2eSelector('short_profile.input.send_message'))
          .first();
        await expect(shortProfileInput).toBeVisible({ timeout: 10000 });
        await shortProfileInput.fill(quickDmText);
        await shortProfileInput.press('Enter');
      }
    );

    await AllureReporter.step(
      'Verify User B navigates to DM with User A and quick DM is delivered',
      async () => {
        await expect(pageB).toHaveURL(/\/chat\/direct\/message\//, { timeout: 15000 });
        const dmMsg = pageB
          .locator(generateE2eSelector('message.item'))
          .filter({ hasText: quickDmText })
          .last();
        await expect(dmMsg).toBeVisible({ timeout: 15000 });

        await messageHelperB.verifyMessageVisibleInMainChat(quickDmText);
      }
    );

    await clanFactory.cleanupClan(pageA).catch(() => {});
  });
});
