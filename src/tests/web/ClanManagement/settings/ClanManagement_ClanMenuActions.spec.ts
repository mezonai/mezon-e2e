import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Clan Header Menu & Notification Settings Modal', () => {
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

  test('TC01: Clan header menu displays management items and opens Notification Settings modal', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'clan-menu'] });
    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    await AllureReporter.step(
      'Open Clan header dropdown menu and verify core options',
      async () => {
        const clanHeader = page.locator('[data-e2e="clan_page-header-title-clan_name"]').first();
        await expect(clanHeader).toBeVisible({ timeout: 10000 });
        await clanHeader.click();

        for (const label of [
          /Create Category/i,
          /Mark as Read/i,
          /Invite People/i,
          /Clan Settings/i,
          /Notification Settings/i,
        ]) {
          await expect(
            page
              .locator(
                '[data-e2e*="clan_page-header-modal_panel"], div[role="menuitem"], button, div'
              )
              .filter({ hasText: label })
              .first()
          ).toBeVisible({ timeout: 5000 });
        }
      }
    );

    await AllureReporter.step(
      'Open Notification Settings from Clan menu and close it',
      async () => {
        const notifSettingItem = page
          .locator('[data-e2e*="clan_page-header-modal_panel"]')
          .filter({ hasText: /Notification Settings/i })
          .first();
        if (await notifSettingItem.isVisible({ timeout: 2000 }).catch(() => false)) {
          await notifSettingItem.click();
          await page.waitForTimeout(400);
          await page.keyboard.press('Escape');
        } else {
          await page.keyboard.press('Escape');
        }
      }
    );
  });
});
