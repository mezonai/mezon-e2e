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

test.describe('Clan Management - Channels Overview Page (/channel-setting)', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'ChanOverview',
        suiteName: 'Clan Channels Overview',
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

  test('TC01: Navigate to Channels overview page, verify created channel, and filter by search', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'channel-setting', 'search'] });
    const unique = Date.now().toString(36).slice(-6);
    const channelName = `ch-list-${unique}`;

    await AllureReporter.step('Create a text channel in clan', async () => {
      await clanPage.createNewChannel(ChannelType.TEXT, channelName);
      expect(await clanPage.isNewChannelPresent(channelName)).toBe(true);
    });

    await AllureReporter.step('Open Channels overview page and verify list', async () => {
      const channelsLink = page.locator('a[href*="/channel-setting"]').first();
      await expect(channelsLink).toBeVisible({ timeout: 5000 });
      await channelsLink.click();

      await page.waitForURL(url => url.pathname.includes('/channel-setting'), { timeout: 10000 });
      const searchInput = page.locator('input[type="text"]').last();
      await expect(searchInput).toBeVisible({ timeout: 5000 });

      await expect(
        page.locator('table, [role="table"], main, div').getByText(channelName).last()
      ).toBeVisible({
        timeout: 10000,
      });

      await searchInput.fill(channelName);
      await expect(
        page.locator('table, [role="table"], main, div').getByText(channelName).last()
      ).toBeVisible({
        timeout: 5000,
      });

      await searchInput.fill(`no-match-${unique}`);
      await expect(page.locator('table, [role="table"]').getByText(channelName)).toBeHidden({
        timeout: 5000,
      });

      await searchInput.fill('');
      await expect(
        page.locator('table, [role="table"], main, div').getByText(channelName).last()
      ).toBeVisible({
        timeout: 5000,
      });
    });
  });
});
