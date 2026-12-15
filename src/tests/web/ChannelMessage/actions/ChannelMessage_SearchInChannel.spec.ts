import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - In-Channel Search Bar & Results', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'SearchMsg',
        suiteName: 'Channel Message Search',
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

  test('TC01: Search message in channel via header Search bar and verify matching result appears', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'search-message'] });
    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-6);
    const channelName = `search-ch-${unique}`;
    const keyword = `FindMe${unique}`;
    const messageText = `Hello ${keyword} world`;

    await AllureReporter.step('Create text channel and send a searchable message', async () => {
      await clanPage.createNewChannel(ChannelType.TEXT, channelName);
      expect(await clanPage.isNewChannelPresent(channelName)).toBe(true);
      await clanPage.openChannelByName(channelName);

      await messageHelper.sendTextMessage(messageText);
      await expect(page.getByText(messageText).first()).toBeVisible({ timeout: 10000 });
    });

    await AllureReporter.step(
      'Focus channel Search bar, verify Search Options, and submit query',
      async () => {
        const searchInput = page.getByPlaceholder('Search').first();
        await expect(searchInput).toBeVisible({ timeout: 5000 });
        await searchInput.click();

        await expect(page.getByText(/SEARCH OPTIONS/i).first()).toBeVisible({ timeout: 5000 });
        await expect(page.getByText(/search by message sender/i).first()).toBeVisible({
          timeout: 5000,
        });

        await searchInput.fill(keyword);
        await searchInput.press('Enter');

        await expect(page.getByText(/Search Results|Results/i).first()).toBeVisible({
          timeout: 10000,
        });
        await expect(page.getByText(messageText).last()).toBeVisible({ timeout: 10000 });
      }
    );
  });
});
