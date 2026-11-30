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
import { CHANNEL_MESSAGE_STEPS } from './ChannelMessageTestConstants';

test.describe('Channel Messages - Report Message Modal Flow', () => {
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

  async function setupClanAndInvite(dual: { pageA: any; pageB: any }) {
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.verifyMutualFriends, async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.createClan, async () => {
      await currentFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'ReportMsgTest',
          suiteName: 'Channel Messages - Report Message',
        }),
        pageA
      );
    });

    await AllureReporter.step(CHANNEL_MESSAGE_STEPS.inviteToClan, async () => {
      await clanPageA.clickButtonInvitePeopleFromMenu();
      const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
      await clanPageB.joinClanByUrlInvite(inviteUrl);
    });
  }

  test('TC01: User can open Report Message modal, select reason, submit and skip follow-up actions', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'report-message'] });
    const { pageA, pageB } = dual;
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    await setupClanAndInvite(dual);

    const targetMessage = `Reportable message ${Date.now().toString(36)}`;
    await AllureReporter.step('User A sends a message in general channel', async () => {
      await messageHelperA.sendTextMessage(targetMessage);
      const msgOnB = pageB
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: targetMessage })
        .last();
      if (!(await msgOnB.isVisible({ timeout: 8000 }).catch(() => false))) {
        await pageB.reload({ waitUntil: 'domcontentloaded' });
      }
      await expect(msgOnB).toBeVisible({ timeout: 10000 });
    });

    await AllureReporter.step(
      'User B right-clicks message and opens Report Message modal',
      async () => {
        const msgLocator = pageB
          .locator('[data-e2e="message-item"]')
          .filter({ hasText: targetMessage })
          .last();
        await msgLocator.scrollIntoViewIfNeeded().catch(() => {});
        await msgLocator.click({ button: 'right' });

        const reportItem = pageB
          .locator('div[role="menuitem"], [data-e2e*="message_action"]')
          .filter({ hasText: /Report Message|Báo cáo tin nhắn/i })
          .first();
        await expect(reportItem).toBeVisible({ timeout: 5000 });
        await reportItem.click();
      }
    );

    await AllureReporter.step('Verify Report modal, select Spam reason and submit', async () => {
      const modal = pageB.locator('.fixed.inset-0.z-50').first();
      await expect(modal).toBeVisible({ timeout: 5000 });

      const submitBtn = modal
        .locator('button')
        .filter({ hasText: /Submit|Gửi/i })
        .first();
      await expect(submitBtn).toBeDisabled();

      const spamReason = modal.locator('label').filter({ hasText: /Spam/i }).first();
      await expect(spamReason).toBeVisible({ timeout: 5000 });
      await spamReason.click();
      await expect(submitBtn).toBeEnabled({ timeout: 3000 });
      await submitBtn.click();

      const skipBtn = modal
        .locator('button')
        .filter({ hasText: /Skip|Bỏ qua/i })
        .first();
      await expect(skipBtn).toBeVisible({ timeout: 10000 });
      await skipBtn.click();
      await expect(modal).toBeHidden({ timeout: 5000 });
    });
  });

  test('TC02: Report Message modal validates Other custom reason input and cancels cleanly', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'report-message'] });
    const { pageA, pageB } = dual;
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    await setupClanAndInvite(dual);

    const targetMessage = `Report other reason ${Date.now().toString(36)}`;
    await AllureReporter.step('User A sends a message', async () => {
      await messageHelperA.sendTextMessage(targetMessage);
      await expect(
        pageB.locator('[data-e2e="message-item"]').filter({ hasText: targetMessage }).last()
      ).toBeVisible({ timeout: 10000 });
    });

    await AllureReporter.step('User B opens Report Message modal and selects Other', async () => {
      const msgLocator = pageB
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: targetMessage })
        .last();
      await msgLocator.click({ button: 'right' });

      const reportItem = pageB
        .locator('div[role="menuitem"], [data-e2e*="message_action"]')
        .filter({ hasText: /Report Message|Báo cáo tin nhắn/i })
        .first();
      await expect(reportItem).toBeVisible({ timeout: 5000 });
      await reportItem.click();

      const modal = pageB.locator('.fixed.inset-0.z-50').first();
      await expect(modal).toBeVisible({ timeout: 5000 });

      const otherReason = modal
        .locator('label')
        .filter({ hasText: /Other|Khác/i })
        .first();
      await expect(otherReason).toBeVisible({ timeout: 5000 });
      await otherReason.click();

      const customInput = modal.locator('textarea').first();
      await expect(customInput).toBeVisible({ timeout: 3000 });

      const submitBtn = modal
        .locator('button')
        .filter({ hasText: /Submit|Gửi/i })
        .first();
      await expect(submitBtn).toBeDisabled();

      await customInput.fill('Custom report reason from E2E');
      await expect(submitBtn).toBeEnabled({ timeout: 3000 });

      const cancelBtn = modal
        .locator('button')
        .filter({ hasText: /Cancel|Hủy/i })
        .first();
      await cancelBtn.click();
      await expect(modal).toBeHidden({ timeout: 5000 });
    });
  });
});
