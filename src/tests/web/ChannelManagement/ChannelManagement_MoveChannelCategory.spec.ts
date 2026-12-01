import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Channel Management - Move Text Channel to Another Category', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'MoveCat',
        suiteName: 'Move Channel Category',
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

  test('TC01: Create a category and text channel, move channel via Channel Settings -> Category tab', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-management', 'move-category'] });
    const unique = Date.now().toString(36).slice(-6);
    const targetCategory = `target-cat-${unique}`;
    const channelName = `move-ch-${unique}`;

    await AllureReporter.step('Create target category via clan header menu', async () => {
      await clanPage.closeAllModals();
      await page.locator('[data-e2e="clan_page-header-title-clan_name"]').first().click();

      const createCatItem = page
        .locator('[data-e2e*="clan_page-header-modal_panel"]')
        .filter({ hasText: /Create Category/i })
        .first();
      await expect(createCatItem).toBeVisible({ timeout: 5000 });
      await createCatItem.click();

      const catInput = page.locator('input[placeholder*="Category" i], input[type="text"]').last();
      await expect(catInput).toBeVisible({ timeout: 5000 });
      await catInput.fill(targetCategory);

      await page
        .locator('button')
        .filter({ hasText: /^Create Category$/i })
        .first()
        .click();
      await expect(
        page
          .locator('[data-e2e="clan_page-side_bar-channel_list-category-name"]')
          .filter({ hasText: new RegExp(targetCategory, 'i') })
          .first()
      ).toBeVisible({ timeout: 8000 });
    });

    await AllureReporter.step(
      'Create text channel and open Channel Settings -> Category',
      async () => {
        await clanPage.createNewChannel(ChannelType.TEXT, channelName);
        expect(await clanPage.isNewChannelPresent(channelName)).toBe(true);
        await clanPage.openChannelSettings(channelName);

        const categoryTab = page
          .locator('button')
          .filter({ hasText: /^Category$/i })
          .first();
        await expect(categoryTab).toBeVisible({ timeout: 5000 });
        await categoryTab.click();

        await expect(
          page.locator('[data-e2e="channel_setting_page-category-channel_name"]')
        ).toContainText(channelName, { timeout: 5000 });
      }
    );

    await AllureReporter.step('Select target category and verify channel moved', async () => {
      const dropdown = page.locator('[data-e2e="channel_setting_page-category-dropdown"]');
      await expect(dropdown).toBeVisible({ timeout: 5000 });
      await dropdown.click();

      const targetItem = page
        .locator('[data-e2e="channel_setting_page-category-item"]')
        .filter({ hasText: new RegExp(targetCategory, 'i') })
        .first();
      await expect(targetItem).toBeVisible({ timeout: 5000 });
      await targetItem.click();

      await expect(page.locator('[data-e2e="channel_setting_page-category-dropdown"]')).toBeHidden({
        timeout: 10000,
      });
      expect(await clanPage.isNewChannelPresent(channelName)).toBe(true);
    });
  });
});
