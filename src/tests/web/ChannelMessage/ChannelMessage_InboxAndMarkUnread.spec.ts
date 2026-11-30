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

test.describe('Channel Messages - Add To Inbox & Mark Unread Context Actions', () => {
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

  test('TC01: Right-clicking a message and clicking Add To Inbox saves message to Inbox', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'add-to-inbox'] });
    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const msgText = `Inbox saved msg ${Date.now().toString(36)}`;
    await AllureReporter.step('Send message and click Add To Inbox', async () => {
      await messageHelpers.sendTextMessage(msgText);
      const msgLocator = page
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: msgText })
        .last();
      await expect(msgLocator).toBeVisible({ timeout: 10000 });
      await msgLocator.click({ button: 'right' });

      const addToInboxItem = page
        .locator('div[role="menuitem"], [data-e2e*="message_action"]')
        .filter({ hasText: /^Add To Inbox$/i })
        .first();
      await expect(addToInboxItem).toBeVisible({ timeout: 5000 });
      await addToInboxItem.click();
    });

    await AllureReporter.step(
      'Open Inbox header popover and verify saved message appears',
      async () => {
        const inboxBtn = page
          .locator('button[data-e2e="chat-channel_message-header-button-inbox"]')
          .first();
        await expect(inboxBtn).toBeVisible({ timeout: 5000 });
        await inboxBtn.click();

        await expect(page.getByText(msgText).last()).toBeVisible({ timeout: 8000 });
        await page.keyboard.press('Escape');
      }
    );
  });

  test('TC02: Right-clicking a message and clicking Mark Unread marks channel unread', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'mark-unread'] });
    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const msgText = `Mark unread msg ${Date.now().toString(36)}`;
    await AllureReporter.step('Send message and click Mark Unread', async () => {
      await messageHelpers.sendTextMessage(msgText);
      const msgLocator = page
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: msgText })
        .last();
      await expect(msgLocator).toBeVisible({ timeout: 10000 });
      await msgLocator.click({ button: 'right' });

      const markUnreadItem = page
        .locator('div[role="menuitem"], [data-e2e*="message_action"]')
        .filter({ hasText: /^Mark Unread$/i })
        .first();
      await expect(markUnreadItem).toBeVisible({ timeout: 5000 });
      await markUnreadItem.click();

      const unreadMarker = page
        .locator('span, div')
        .filter({ hasText: /New|Unread|Mới/i })
        .first();
      await expect(unreadMarker).toBeVisible({ timeout: 5000 });
    });
  });
});
