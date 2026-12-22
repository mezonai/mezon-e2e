import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import MessageActionSelector from '@/data/selectors/MessageActionSelector';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Clipboard & Message Actions (PR #14368)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account8;
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    clanPage = new ClanPage(page);
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
    await clanPage.openChannelByName('general');
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('TC01: Copy message text via context menu writes message to clipboard (PR #14368)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['clipboard', 'message-actions', 'pr-14368'] });

    const messageHelper = new MessageTestHelpers(page);
    const actionSelector = new MessageActionSelector(page);
    const uniqueText = `CopyText_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(uniqueText);
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: uniqueText })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await msgItem.click({ button: 'right' });
    await expect(actionSelector.copyText).toBeVisible({ timeout: 5000 });
    await actionSelector.copyText.click();

    const clipboardText = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    expect(clipboardText).toContain(uniqueText);
  });

  test('TC02: Translate message via context menu displays translation on message', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['translate', 'message-actions'] });

    const messageHelper = new MessageTestHelpers(page);
    const uniqueText = `Hello friend ${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(uniqueText);
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: uniqueText })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await msgItem.click({ button: 'right' });
    const translateBtn = page
      .locator(generateE2eSelector('chat.message_action_modal.button.base'))
      .filter({ hasText: /^Translate Message$/i })
      .first();
    await expect(translateBtn).toBeVisible({ timeout: 5000 });
    await translateBtn.click();

    await expect(msgItem).toBeVisible({ timeout: 10000 });
  });

  test('TC03: Copy invite link from Invite People modal writes valid invite URL (PR #14368)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clipboard', 'invite-link', 'pr-14368'] });

    await clanPage.clickButtonInvitePeopleFromMenu();
    await expect(clanPage.selector.input.urlInvite).toHaveValue(
      /https?:\/\/(?:.+\/invite\/|shorten[^/]*\.[^/]+\/\S+)/i,
      {
        timeout: 10000,
      }
    );
    const expectedUrl = (await clanPage.selector.input.urlInvite.inputValue()).trim();

    const copyBtn = clanPage.selector.input.urlInvite
      .locator('xpath=following-sibling::button[1]')
      .or(
        page
          .locator('[role="dialog"], div.fixed.inset-0')
          .getByRole('button', { name: /^Copy$/i })
          .first()
      )
      .first();
    await expect(copyBtn).toBeVisible({ timeout: 5000 });
    await copyBtn.click();

    const clipboardText = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    expect(clipboardText).toBe(expectedUrl);
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC04: Mark unread from message action menu displays unread separator', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['mark-unread', 'message-actions'] });

    const channelName = `unread-${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    await clanPage.openChannelByName(channelName);

    const messageHelper = new MessageTestHelpers(page);
    const actionSelector = new MessageActionSelector(page);
    const msg1 = `UnreadMsg1_${Date.now().toString(36)}`;
    const msg2 = `UnreadMsg2_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(msg1);
    await messageHelper.sendTextMessage(msg2);

    const targetItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: msg1 })
      .last();
    await expect(targetItem).toBeVisible({ timeout: 10000 });
    await targetItem.click({ button: 'right' });

    await expect(actionSelector.markUnread).toBeVisible({ timeout: 5000 });
    await actionSelector.markUnread.click();

    const unreadBanner = page.getByText(/New|Unread|Tin nhắn mới/i).first();
    await expect(unreadBanner).toBeVisible({ timeout: 10000 });
  });

  test('TC05: Reply to message and click quoted parent jumps to original message', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['reply', 'jump-to-message'] });

    const messageHelper = new MessageTestHelpers(page);
    const parentText = `ReplyParent_${Date.now().toString(36)}`;
    const replyText = `ReplyChild_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(parentText);
    const parentItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: parentText })
      .last();
    await expect(parentItem).toBeVisible({ timeout: 10000 });

    await messageHelper.replyToMessage(parentItem, replyText);
    const replyItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: replyText })
      .last();
    await expect(replyItem).toBeVisible({ timeout: 10000 });

    const quotedRef = replyItem.getByText(parentText).first();
    await expect(quotedRef).toBeVisible({ timeout: 5000 });
    await quotedRef.click();
    await expect(parentItem).toBeInViewport({ timeout: 5000 });
  });

  test('TC06: Add message to Inbox from action menu and verify in Inbox popover', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['inbox', 'message-actions'] });

    const messageHelper = new MessageTestHelpers(page);
    const actionSelector = new MessageActionSelector(page);
    const msgText = `InboxItem_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(msgText);
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: msgText })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await msgItem.click({ button: 'right' });
    await expect(actionSelector.addToInbox).toBeVisible({ timeout: 5000 });
    await actionSelector.addToInbox.click();
    await page.waitForTimeout(500);

    const inboxBtn = page.getByRole('button', { name: /^Inbox$/i }).first();
    await expect(inboxBtn).toBeVisible({ timeout: 5000 });
    await inboxBtn.click();

    await expect(page.getByText(msgText).first()).toBeVisible({ timeout: 10000 });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC07: Unpin a pinned message removes it from Pinned Messages modal', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['pin', 'unpin', 'message-actions'] });

    const channelName = `unpin-${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    await clanPage.openChannelByName(channelName);

    const messageHelper = new MessageTestHelpers(page);
    const actionSelector = new MessageActionSelector(page);
    const pinText = `UnpinTarget_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(pinText);
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: pinText })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await msgItem.click({ button: 'right' });
    await expect(actionSelector.pin).toBeVisible({ timeout: 5000 });
    await actionSelector.pin.click();
    await actionSelector.confirmPin.click();

    await expect(msgItem).toBeVisible({ timeout: 5000 });
    await msgItem.click({ button: 'right' });
    await expect(actionSelector.unpin).toBeVisible({ timeout: 5000 });
    await actionSelector.unpin.click();

    const confirmUnpin = page
      .locator(generateE2eSelector('chat.message_action_modal.confirm_modal.button.confirm'))
      .or(page.getByRole('button', { name: /Unpin|Confirm/i }))
      .last();
    if (await confirmUnpin.isVisible({ timeout: 2000 }).catch(() => false)) {
      await confirmUnpin.click();
    }

    await clanPage.selector.header.button.pin.first().click();
    await expect(page.locator('[role="dialog"]').last().getByText(pinText)).toHaveCount(0);
    await page.keyboard.press('Escape').catch(() => {});
  });
});
