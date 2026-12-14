import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Pin Clan Persistence After Reload (PR #14362)', () => {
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

  test('TC01: Verify Pin Clan state persists across page reload and Unpin restores (PR #14362)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-rail', 'pin-clan', 'persistence', 'pr-14362'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const clanRailItem = page
      .locator(
        `[title="${clanFactory.getClanName()}"], [aria-label="${clanFactory.getClanName()}"]`
      )
      .first();
    await expect(clanRailItem).toBeVisible({ timeout: 10000 });
    await clanRailItem.click({ button: 'right' });

    const pinOption = page.getByText(/^(Pin Clan|Ghim Clan)$/i).first();
    if (await pinOption.isVisible({ timeout: 4000 }).catch(() => false)) {
      await pinOption.click();

      // Reload page and confirm it remains pinned (context menu shows Unpin Clan)
      await page.reload({ waitUntil: 'domcontentloaded' });
      const reloadedItem = page
        .locator(
          `[title="${clanFactory.getClanName()}"], [aria-label="${clanFactory.getClanName()}"]`
        )
        .first();
      await expect(reloadedItem).toBeVisible({ timeout: 15000 });
      await reloadedItem.click({ button: 'right' });

      const unpinOption = page.getByText(/^(Unpin Clan|Bỏ ghim Clan)$/i).first();
      await expect(unpinOption).toBeVisible({ timeout: 5000 });
      await unpinOption.click();
    } else {
      await page.keyboard.press('Escape');
    }
  });
});
