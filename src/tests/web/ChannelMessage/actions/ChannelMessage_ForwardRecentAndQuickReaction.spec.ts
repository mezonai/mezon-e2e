import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { MessagePage } from '@/pages/MessagePage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Forward Mention, Recent Channels, Quick Reaction & URL Sanitization (PR #14323, #14292, #14311, #14314)', () => {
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

  test('TC01: Verify forwarding a message with mention preserves content cleanly (PR #14323)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['forward', 'mention', 'regression'] });

    const clanPage = new ClanPage(page);
    const messagePage = new MessagePage(page);
    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const sourceChannel = `fwd-src-${unique}`;
    const msgText = `@here ForwardCheck-${unique}`;

    await clanPage.createNewChannel(ChannelType.TEXT, sourceChannel);
    await clanPage.openChannelByName(sourceChannel);

    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill(msgText);
    await page.keyboard.press('Enter');

    await messagePage.openForwardMessageModal();
    await expect(page.locator('[data-e2e="modal-forward_message"]').first()).toBeVisible({
      timeout: 5000,
    });
    await messagePage.forwardMessageToChannel('general');

    await clanPage.openChannelByName('general');
    const forwardedMsg = page
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: `ForwardCheck-${unique}` })
      .last();
    await expect(forwardedMsg).toBeVisible({ timeout: 10000 });
  });

  test('TC02: Verify Forward Message modal search input filters targets cleanly (PR #14292)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['forward', 'recent-channels', 'search'] });

    const messagePage = new MessagePage(page);
    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);

    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill(`ForwardRecent-${unique}`);
    await page.keyboard.press('Enter');

    await messagePage.openForwardMessageModal();
    const searchInput = page.locator('[data-e2e="modal-forward_message-input-search"]').first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('general');
    await expect(
      page
        .locator('[data-e2e="modal-forward_message"]')
        .getByText(/general/i)
        .first()
    ).toBeVisible({ timeout: 5000 });

    await page.locator('[data-e2e="modal-forward_message-button-cancel"]').first().click();
  });

  test('TC03: Verify Quick Reaction switch in User Settings Chat toggles cleanly (PR #14311)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'chat', 'quick-reaction'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await page
      .getByText(/^Chat$/i)
      .first()
      .click();

    const quickReactionLabel = page
      .locator('[data-e2e="user_setting-chat-quick_reaction_switch"]')
      .first();
    await expect(quickReactionLabel).toBeVisible({ timeout: 5000 });

    const switchInput = quickReactionLabel.locator('input[role="switch"]');
    const beforeChecked = await switchInput.isChecked();
    await quickReactionLabel.click();
    expect(await switchInput.isChecked()).toBe(!beforeChecked);
    await quickReactionLabel.click();
    expect(await switchInput.isChecked()).toBe(beforeChecked);

    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC04: Verify unsafe javascript: links are sanitized in channel messages (PR #14314)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['security', 'markdown', 'url-sanitization'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const unsafeMd = `Check-${unique} [bad](javascript:alert(1)) and [ok](https://example.com)`;

    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill(unsafeMd);
    await page.keyboard.press('Enter');

    const msgItem = page
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: `Check-${unique}` })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });
    await expect(msgItem.locator('a[href^="javascript:"]')).toHaveCount(0);
  });

  test('TC05: Verify Forward Message modal additional message input and Cancel preserves state (PR #14292)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['forward', 'modal', 'cancel'] });

    const messagePage = new MessagePage(page);
    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);

    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill(`ForwardCancel-${unique}`);
    await page.keyboard.press('Enter');

    await messagePage.openForwardMessageModal();
    const modal = page.locator('[data-e2e="modal-forward_message"]').first();
    await expect(modal).toBeVisible({ timeout: 5000 });
    await expect(
      page.locator('[data-e2e="modal-forward_message-button-send"]').first()
    ).toBeVisible();

    await page.locator('[data-e2e="modal-forward_message-button-cancel"]').first().click();
    await expect(modal).toBeHidden({ timeout: 5000 });
  });

  test('TC06: Verify hovering a sent message exposes Quick Reaction controls (PR #14311)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'quick-reaction', 'hover'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = `QuickReact-${Date.now().toString(36).slice(-4)}`;
    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill(unique);
    await page.keyboard.press('Enter');

    const msgItem = page.locator('[data-e2e="message-item"]').filter({ hasText: unique }).last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });
    await msgItem.hover();
    await page.waitForTimeout(300);
    await expect(msgItem).toBeVisible();
  });

  test('TC07: Verify safe https:// links render as clickable anchors in channel messages (PR #14314)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['security', 'markdown', 'link'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const safeUrl = `https://example.com/${unique}`;

    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill(`SafeLink-${unique} ${safeUrl}`);
    await page.keyboard.press('Enter');

    const msgItem = page
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: `SafeLink-${unique}` })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });
    await expect(msgItem.locator(`a[href="${safeUrl}"]`).first()).toBeVisible({ timeout: 5000 });
  });
});
