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

test.describe('Channel Management - Global Quick Switcher (Ctrl+K)', () => {
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(ClanSetupHelper.configs.channelManagement, page);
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

  test('TC01: Open Quick Switcher with Ctrl+K, search newly created channel and navigate to it', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-management', 'quick-switcher'] });
    const clanPage = new ClanPage(page);
    const targetChannel = `qs-ch-${Date.now().toString(36)}`.slice(0, 18);

    await AllureReporter.step(`Create channel ${targetChannel} and switch to general`, async () => {
      await clanPage.createNewChannel(ChannelType.TEXT, targetChannel);
      expect(await clanPage.isNewChannelPresent(targetChannel)).toBe(true);
      await clanPage.openChannelByName('general');
    });

    await AllureReporter.step('Press Ctrl+K, search target channel and select it', async () => {
      await page.keyboard.press('Control+k');
      const searchInput = page
        .locator(
          '[data-e2e="chat-search_message-input"], input[placeholder*="Search" i], input[placeholder*="Where would you like to go" i]'
        )
        .last();
      await expect(searchInput).toBeVisible({ timeout: 5000 });
      await searchInput.fill(targetChannel);
      await page.waitForTimeout(500);

      const modalOverlay = page.locator('div[class*="bg-modal-overlay"]').last();
      const resultItem = modalOverlay
        .locator(
          '[data-e2e="chat-search_message-select-item"], div[role="option"], button, a, div[class*="cursor-pointer"]'
        )
        .filter({ hasText: targetChannel })
        .first();
      await expect(resultItem).toBeVisible({ timeout: 5000 });
      await resultItem.click({ force: true });

      const headerTitle = page
        .locator('p, h1, h2, h3')
        .filter({ hasText: new RegExp(`^${targetChannel}$`, 'i') })
        .first();
      await expect(headerTitle).toBeVisible({ timeout: 8000 });
    });
  });
});
