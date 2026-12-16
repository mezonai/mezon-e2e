import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, GLOBAL_CONFIG } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Clan Management & Search - Invalid Invite, Member Pagination & Search UI (PR #14377, #14395, #14398)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({
      page,
      clanFactory,
      credentials,
    });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test('TC01: Verify invalid clan invitation route shows invalid message and Back to Mezon button (PR #14377)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['clan-invite', 'invalid-invite', 'pr-14377'] });

    await AllureReporter.step('Navigate to invalid clan invite link', async () => {
      const invalidUrl = joinUrlPaths(
        GLOBAL_CONFIG.LOCAL_BASE_URL,
        '/invite/invalid-e2e-invite-000000'
      );
      await page.goto(invalidUrl, { waitUntil: 'domcontentloaded' });
    });

    await AllureReporter.step(
      'Verify invalid invitation card and Back to Mezon navigation',
      async () => {
        const invalidMsg = page.getByText(/invitation is not valid or has expired/i).first();
        await expect(invalidMsg).toBeVisible({ timeout: 15000 });

        const backBtn = page.getByRole('button', { name: /Back to Mezon/i }).first();
        await expect(backBtn).toBeVisible({ timeout: 5000 });
        await backBtn.click();
        await expect(page).toHaveURL(/\/(mezon|chat)/, { timeout: 10000 });
      }
    );
  });

  test('TC02: Verify Clan Members page pagination selector switches page size cleanly (PR #14395)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['clan-members', 'pagination', 'pr-14395'] });

    await AllureReporter.step('Open Clan Members page', async () => {
      const clanId = clanFactory.getClanUrl().match(/\/clans\/(\d+)/)?.[1];
      expect(clanId).toBeTruthy();
      const membersUrl = joinUrlPaths(
        GLOBAL_CONFIG.LOCAL_BASE_URL,
        `/chat/clans/${clanId}/member-safety`
      );
      await page.goto(membersUrl, { waitUntil: 'domcontentloaded' });
    });

    await AllureReporter.step(
      'Verify pagination bar and switch page size from 10 to 50',
      async () => {
        const membersSummary = page.getByText(/members of/i).first();
        await expect(membersSummary).toBeVisible({ timeout: 15000 });

        const pageSizeTrigger = page
          .locator('div.cursor-pointer')
          .filter({ hasText: /^10$/ })
          .first();
        await expect(pageSizeTrigger).toBeVisible({ timeout: 5000 });
        await pageSizeTrigger.click();

        const option50 = page.getByText('50', { exact: true }).last();
        await expect(option50).toBeVisible({ timeout: 5000 });
        await option50.click();

        await expect(
          page.locator('div.cursor-pointer').filter({ hasText: /^50$/ }).first()
        ).toBeVisible({
          timeout: 5000,
        });
      }
    );
  });

  test('TC03: Verify Channel Search shows EmptySearch for unmatched query and highlights matched message (PR #14398)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-search', 'empty-search', 'pr-14398'] });

    const messageHelpers = new MessageTestHelpers(page);
    const token = `SearchTarget_${Date.now().toString(36)}`;

    await AllureReporter.step('Send a unique message in channel', async () => {
      await messageHelpers.sendTextMessage(token);
      const sentMsg = page
        .locator(generateE2eSelector('message.item'))
        .filter({ hasText: token })
        .last();
      await expect(sentMsg).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step('Search unmatched term and verify EmptySearch state', async () => {
      const searchInput = page
        .locator('input[placeholder*="Search" i], [data-e2e*="search"] input')
        .first();
      await expect(searchInput).toBeVisible({ timeout: 10000 });
      await searchInput.fill(`NoMatch_${Date.now().toString(36)}`);
      await searchInput.press('Enter');

      const emptyImg = page.locator('img[src*="empty-search.svg"]').first();
      await expect(emptyImg).toBeVisible({ timeout: 10000 });
    });

    await AllureReporter.step('Search unique term and verify matched result', async () => {
      const searchInput = page
        .locator('input[placeholder*="Search" i], [data-e2e*="search"] input')
        .first();
      await searchInput.fill(token);
      await searchInput.press('Enter');

      const matchedResult = page.getByText(token).last();
      await expect(matchedResult).toBeVisible({ timeout: 10000 });
    });
  });
});
