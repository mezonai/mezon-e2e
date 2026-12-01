import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Rename Category via Category Settings', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'RenameCat',
        suiteName: 'Clan Rename Category',
      }),
      page
    );
    clanFactory.setClanUrl(
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, splitDomainAndPath(clanFactory.getClanUrl()).path)
    );
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    clanPage = new ClanPage(page);
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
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

  test('TC01: Create an empty category, rename it via Edit Category, and verify new name in sidebar', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'category', 'rename-category'] });
    const unique = Date.now().toString(36).slice(-6);
    const initialCategory = `cat-old-${unique}`;
    const renamedCategory = `cat-new-${unique}`;

    await AllureReporter.step('Create empty category via clan header menu', async () => {
      await clanPage.closeAllModals();
      const clanHeader = page.locator('[data-e2e="clan_page-header-title-clan_name"]').first();
      await clanHeader.click();

      const createCategoryOption = page
        .locator('[data-e2e*="clan_page-header-modal_panel"]')
        .filter({ hasText: /Create Category/i })
        .first();
      await expect(createCategoryOption).toBeVisible({ timeout: 5000 });
      await createCategoryOption.click();

      const nameInput = page.locator('input[placeholder*="Category" i], input[type="text"]').last();
      await expect(nameInput).toBeVisible({ timeout: 5000 });
      await nameInput.fill(initialCategory);

      const createBtn = page
        .locator('button')
        .filter({ hasText: /^Create Category$/i })
        .first();
      await expect(createBtn).toBeEnabled({ timeout: 5000 });
      await createBtn.click();

      const categoryBtn = page
        .locator('[data-e2e="clan_page-side_bar-channel_list-category-name"]')
        .filter({ hasText: new RegExp(initialCategory, 'i') })
        .first();
      await expect(categoryBtn).toBeVisible({ timeout: 10000 });
    });

    await AllureReporter.step('Open Edit Category, rename category, and save', async () => {
      const categoryBtn = page
        .locator('[data-e2e="clan_page-side_bar-channel_list-category-name"]')
        .filter({ hasText: new RegExp(initialCategory, 'i') })
        .first();
      await categoryBtn.click({ button: 'right' });

      const editCategoryBtn = page
        .locator('div[role="menuitem"], button, [data-e2e*="panel-item"]')
        .filter({ hasText: /Edit Category/i })
        .first();
      await expect(editCategoryBtn).toBeVisible({ timeout: 5000 });
      await editCategoryBtn.click();

      const catNameInput = page.locator('input').last();
      await expect(catNameInput).toBeVisible({ timeout: 5000 });
      await catNameInput.fill(renamedCategory);

      const saveBtn = page.getByRole('button', { name: /^Save Changes$/i }).first();
      await expect(saveBtn).toBeEnabled({ timeout: 5000 });
      await saveBtn.click();

      const closeSettingsBtn = page.locator('[data-e2e*="close"], button:has-text("ESC")').first();
      if (await closeSettingsBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await closeSettingsBtn.click();
      } else {
        await page.keyboard.press('Escape');
      }
    });

    await AllureReporter.step('Verify renamed category appears in sidebar', async () => {
      const renamedBtn = page
        .locator('[data-e2e="clan_page-side_bar-channel_list-category-name"]')
        .filter({ hasText: new RegExp(renamedCategory, 'i') })
        .first();
      await expect(renamedBtn).toBeVisible({ timeout: 10000 });
    });
  });
});
