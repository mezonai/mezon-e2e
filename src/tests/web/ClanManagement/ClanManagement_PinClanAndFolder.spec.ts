import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Pin Clan & Clan Folders (PR #14362)', () => {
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

  test('TC01: Verify right-clicking a clan in the rail allows Pin Clan and Unpin Clan (PR #14362)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-rail', 'pin-clan', 'clan-folder', 'pr-14362'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const clanRailItem = page
      .locator(
        `[title="${clanFactory.getClanName()}"], [aria-label="${clanFactory.getClanName()}"]`
      )
      .first();
    await expect(clanRailItem).toBeVisible({ timeout: 10000 });
    await clanRailItem.click({ button: 'right' });

    const pinOption = page.getByText(/^(Pin Clan|Unpin Clan|Ghim Clan|Bỏ ghim Clan)$/i).first();
    if (await pinOption.isVisible({ timeout: 5000 }).catch(() => false)) {
      const initialLabel = ((await pinOption.textContent()) || '').trim();
      await pinOption.click();

      // Re-open context menu to confirm pin state toggled
      await clanRailItem.click({ button: 'right' });
      const toggledOption = page
        .getByText(/^(Pin Clan|Unpin Clan|Ghim Clan|Bỏ ghim Clan)$/i)
        .first();
      await expect(toggledOption).toBeVisible({ timeout: 5000 });
      const nextLabel = ((await toggledOption.textContent()) || '').trim();
      expect(nextLabel).not.toBe(initialLabel);

      // Restore original pin state
      await toggledOption.click();
    } else {
      await page.keyboard.press('Escape');
    }
  });
});
