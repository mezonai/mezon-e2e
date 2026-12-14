import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Clan Settings - Transfer Ownership Page & Grouped Sidebar (PR #14394)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account3;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.clanManagement,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page).catch(() => {});
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('TC01: Verify Clan Settings grouped sidebar displays Transfer Ownership tab and renders page (PR #14394)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['clan-settings', 'transfer-ownership', 'sidebar', 'pr-14394'],
    });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await clanPage.openClanSettings();

    const transferTab = page.getByText(/^Transfer Ownership$/i).first();
    await expect(transferTab).toBeVisible({ timeout: 10000 });
    await transferTab.click();

    // Verify Transfer Ownership heading/search/empty state renders without crashing
    await expect(
      page
        .getByRole('heading', { name: /Transfer Ownership/i })
        .or(page.getByText(/Transfer Ownership/i))
        .first()
    ).toBeVisible({ timeout: 5000 });

    const searchInput = page.locator('input[type="text"], input[placeholder*="Search" i]').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('nonexistent-member-check');
      await expect(searchInput).toHaveValue('nonexistent-member-check');
    }

    await clanPage.closeSettingsClanIfOpen();
  });
});
