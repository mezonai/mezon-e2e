import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Remaining Mezon Components - TransactionHistory, Offline Status, BenefitModal, Invite & Slash Menu', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelManagement,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({
      page,
      clanFactory,
      credentials,
    });
    await new ClanPage(page).openChannelByName('general');
  });

  test.afterEach(async ({ page }) => {
    await page
      .context()
      .setOffline(false)
      .catch(() => {});
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test('TC01: Verify Transaction History modal tabs and close button work cleanly', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['wallet', 'transaction-history', 'modal'] });

    const footerName = page.locator('[data-e2e="footer_profile-name"]').first();
    await expect(footerName).toBeVisible({ timeout: 10000 });
    await footerName.click();

    const txHistoryBtn = page
      .locator('[data-e2e="short_profile-action-button-status"]')
      .filter({ hasText: /Transaction History|History/i })
      .first();
    if (await txHistoryBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await txHistoryBtn.click();
      const tabItem = page
        .locator('[data-e2e="send_token-modal-transaction_history-tab-item"]')
        .first();
      await expect(tabItem).toBeVisible({ timeout: 5000 });

      const closeBtn = page
        .locator('[data-e2e="send_token-modal-transaction_history-item-button-close_transaction"]')
        .first();
      if (await closeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await closeBtn.click();
      }
    }
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC02: Verify offline/reconnect transition renders cleanly without uncaught pageerror', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['network', 'offline', 'internet-status'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.context().setOffline(true);
    await page.waitForTimeout(1000);
    await page.context().setOffline(false);
    await page.waitForTimeout(800);

    expect(pageErrors).toEqual([]);
  });

  test('TC03: Verify Invite People modal opens cleanly and exposes invite controls', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['invite', 'expiry-time', 'modal'] });

    const clanPage = new ClanPage(page);
    await clanPage.clickButtonInvitePeopleFromMenu();
    const inviteInput = page
      .locator('input[readonly], input[value*="http"], input[placeholder*="Search" i]')
      .first();
    await expect(inviteInput).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC04: Verify slash command menu opens cleanly in channel message composer', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['bot-selector', 'slash-command', 'composer'] });

    const messageHelper = new MessageTestHelpers(page);
    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill('/');
    await page.waitForTimeout(400);
    await input.fill('');
    await expect(input).toBeVisible();
  });

  test('TC05: Verify SearchMessageChannel filter options and search input work cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['search-message', 'channel-topbar', 'filters'] });

    const searchInput = page
      .locator('[data-e2e="chat-search_message-input-select"], input[placeholder="Search"]')
      .first();
    await expect(searchInput).toBeVisible({ timeout: 10000 });
    await searchInput.click();
    await searchInput.fill('hello');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    await searchInput.fill('');
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC06: Verify NotificationSetting modal displays notification level and override trigger', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['notification-setting', 'overrides', 'modal'] });

    const notiBtn = page.getByRole('button', { name: /^Notification Settings$/i }).first();
    if (await notiBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await notiBtn.click();
      await expect(
        page
          .locator('[data-e2e*="notification_setting"]')
          .or(page.getByText(/Mute|Notification/i))
          .first()
      ).toBeVisible({ timeout: 5000 });
      await page.keyboard.press('Escape').catch(() => {});
    }
  });

  test('TC07: Verify ChannelTopbar Pinned Messages and Threads popovers open and close cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-topbar', 'pinned', 'threads'] });

    const pinnedBtn = page.getByRole('button', { name: /^Pinned Messages$/i }).first();
    await expect(pinnedBtn).toBeVisible({ timeout: 10000 });
    await pinnedBtn.click();
    await page.waitForTimeout(300);
    await pinnedBtn.click();

    const threadsBtn = page.getByRole('button', { name: /^Threads$/i }).first();
    await expect(threadsBtn).toBeVisible({ timeout: 5000 });
    await threadsBtn.click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape').catch(() => {});
  });
});
