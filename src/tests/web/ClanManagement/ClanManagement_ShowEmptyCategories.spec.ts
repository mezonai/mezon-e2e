import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Show Empty Categories Toggle', () => {
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(ClanSetupHelper.configs.clanManagement, page);
    clanFactory.setClanUrl(
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, splitDomainAndPath(clanFactory.getClanUrl()).path)
    );
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
  });

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
    await clanFactory.cleanupClan(page);
    await AuthHelper.logout(page);
    await context.close();
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Toggling Show Empty Categories hides and restores an empty category in sidebar', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'empty-categories'] });
    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const categoryName = `empty-cat-${Date.now().toString(36)}`.slice(0, 18);

    const categoryLocator = page
      .locator('[data-e2e="clan_page-side_bar-channel_list-category-name"]')
      .filter({ hasText: new RegExp(categoryName, 'i') })
      .first();

    await AllureReporter.step(`Create empty category ${categoryName}`, async () => {
      const clanHeader = page.locator('[data-e2e="clan_page-header-title-clan_name"]').first();
      await clanHeader.click();
      const createCatItem = page
        .locator('[data-e2e*="clan_page-header-modal_panel"]')
        .filter({ hasText: /Create Category/i })
        .first();
      await expect(createCatItem).toBeVisible({ timeout: 5000 });
      await createCatItem.click();

      const catInput = page.locator('input[placeholder*="Category" i], input[type="text"]').last();
      await expect(catInput).toBeVisible({ timeout: 5000 });
      await catInput.fill(categoryName);

      const confirmBtn = page
        .locator('button')
        .filter({ hasText: /^Create Category$/i })
        .first();
      await confirmBtn.click();
      await expect(categoryLocator).toBeVisible({ timeout: 8000 });
    });

    await AllureReporter.step(
      'Toggle Show Empty Categories off and verify category hides',
      async () => {
        const clanHeader = page.locator('[data-e2e="clan_page-header-title-clan_name"]').first();
        await clanHeader.click();
        const toggleItem = page
          .locator('[data-e2e*="clan_page-header-modal_panel"]')
          .filter({ hasText: /Show Empty Categories/i })
          .first();
        await expect(toggleItem).toBeVisible({ timeout: 5000 });
        await toggleItem.click();
        await page.keyboard.press('Escape');

        await expect(categoryLocator).toBeHidden({ timeout: 5000 });
      }
    );

    await AllureReporter.step(
      'Toggle Show Empty Categories back on and verify category reappears',
      async () => {
        const clanHeader = page.locator('[data-e2e="clan_page-header-title-clan_name"]').first();
        await clanHeader.click();
        const toggleItem = page
          .locator('[data-e2e*="clan_page-header-modal_panel"]')
          .filter({ hasText: /Show Empty Categories/i })
          .first();
        await expect(toggleItem).toBeVisible({ timeout: 5000 });
        await toggleItem.click();
        await page.keyboard.press('Escape');

        await expect(categoryLocator).toBeVisible({ timeout: 5000 });
      }
    );
  });
});
