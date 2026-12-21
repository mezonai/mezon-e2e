import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Copy Message Link', () => {
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage1, page);
    clanFactory.setClanUrl(
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, splitDomainAndPath(clanFactory.getClanUrl()).path)
    );
    await context.close();
  });

  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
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

  test('TC01: Right-clicking a message and selecting Copy Text copies exact message content', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'copy-text'] });
    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const msgText = `Copy text msg ${Date.now().toString(36)}`;
    await AllureReporter.step('Send message in general channel', async () => {
      await messageHelpers.sendTextMessage(msgText);
    });

    await AllureReporter.step('Right-click message and click Copy Text', async () => {
      const msgLocator = page
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: msgText })
        .last();
      await expect(msgLocator).toBeVisible({ timeout: 10000 });
      await msgLocator.click({ button: 'right' });

      const copyTextItem = page
        .locator('div[role="menuitem"], [data-e2e*="message_action"]')
        .filter({ hasText: /^Copy Text$/i })
        .first();
      await expect(copyTextItem).toBeVisible({ timeout: 5000 });
      await copyTextItem.click();

      await page.waitForTimeout(300);
      const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
      expect(clipboardText.trim()).toContain(msgText);
    });
  });
});
