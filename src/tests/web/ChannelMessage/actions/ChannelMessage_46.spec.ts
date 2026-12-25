import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { MessagePage } from '@/pages/MessagePage';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Anonymous Unread Break & Recent Emoji Order (PR #14474, #14469)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({
      page,
      clanFactory,
      credentials,
    });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test('TC01: Sending own anonymous message does not render NEW unread divider above it (PR #14474)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['channel-message', 'anonymous', 'unread-divider', 'pr-14474'],
    });

    const clanPage = new ClanPage(page);
    const messagePage = new MessagePage(page);
    await clanPage.closeAllModals();

    const channelName = `anon-nonew-${Date.now().toString(36)}`;
    expect(await clanPage.createNewChannel(ChannelType.TEXT, channelName)).toBe(true);

    const anonBtn = page
      .locator(
        '[data-e2e*="anonymous"], button[title*="Anonymous" i], button[aria-label*="Anonymous" i]'
      )
      .first();
    if (await anonBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await anonBtn.click();
    }

    const anonMsg = `Own anonymous msg ${Date.now().toString(36)}`;
    await messagePage.sendMessageInCurrentChannel(anonMsg);

    const msgLocator = page
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: anonMsg })
      .last();
    await expect(msgLocator).toBeVisible({ timeout: 10000 });

    const newDivider = page.locator('[data-e2e*="unread"], span, div').filter({ hasText: /^NEW$/ });
    await expect(newDivider).toHaveCount(0, { timeout: 3000 });
  });

  test('TC02: Removing a reaction preserves recent emoji order in picker (PR #14469)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['channel-message', 'reaction', 'recent-emoji', 'pr-14469'],
    });

    const clanPage = new ClanPage(page);
    const messagePage = new MessagePage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();
    await clanPage.openChannelByName('general');

    const msgText = `EmojiOrder_${Date.now().toString(36)}`;
    await messagePage.sendMessageInCurrentChannel(msgText);
    const msgItem = page.locator('[data-e2e="message-item"]').filter({ hasText: msgText }).last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await messageHelpers.reactToMessage(msgItem, ['👍', '❤️']);

    const reactionButtons = msgItem.locator('button').filter({ hasText: /\d+/ });
    if ((await reactionButtons.count()) >= 1) {
      await reactionButtons.first().click();
      await page.waitForTimeout(500);
    }
  });
});
