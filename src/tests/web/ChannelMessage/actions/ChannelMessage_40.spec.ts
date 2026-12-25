import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ChannelType } from '@/types/clan-page.types';
import { MessagePage } from '@/pages/MessagePage';
import { ProfilePage } from '@/pages/ProfilePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Message Translation (PR #14329)', () => {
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
    const profilePage = new ProfilePage(page);
    await profilePage.clickLogout().catch(() => false);
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test('TC01: Verify Translate Message context menu renders translation bar and hides cleanly (PR #14329)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-message', 'translation', 'pr-14329'] });

    const messagePage = new MessagePage(page);
    const uniqueText = `Hello translation test ${Date.now()}`;

    await AllureReporter.step('Send a plain text message', async () => {
      await messagePage.sendMessageInCurrentChannel(uniqueText);
    });

    const msgLocator = page
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: uniqueText })
      .last();
    await expect(msgLocator).toBeVisible({ timeout: 10000 });

    await AllureReporter.step('Open context menu and click Translate Message', async () => {
      await messagePage.openMessageActions(msgLocator);
      const translateItem = page
        .locator('[data-e2e="chat-message_action_modal-button-base"]')
        .filter({ hasText: /Translate Message|Dịch tin nhắn/i })
        .first();
      await expect(translateItem).toBeVisible({ timeout: 5000 });
      await translateItem.click();
      await page.keyboard.press('Escape').catch(() => {});
    });

    const translationBox = msgLocator.locator('[data-testid="message-translation"]').first();
    await AllureReporter.step(
      'Verify translation container appears and can be hidden',
      async () => {
        await expect(translationBox).toBeVisible({ timeout: 10000 });
        const hideBtn = translationBox
          .locator('button[aria-label="Hide translation"], button[aria-label*="Ẩn"]')
          .first();
        await expect(hideBtn).toBeVisible({ timeout: 10000 });
        await hideBtn.click({ force: true });
        await expect(translationBox).toBeHidden({ timeout: 5000 });
      }
    );
  });

  test('TC02: Verify switching target language, toggling Show original, and copying translation (PR #14329)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-message', 'translation', 'pr-14329'] });

    await page.route('**/api/translate**', async route => {
      let targetLang = 'vi';
      try {
        const postData = route.request().postDataJSON() as { target_lang?: string } | null;
        if (postData?.target_lang) {
          targetLang = postData.target_lang;
        }
      } catch {
        // Fallback to default targetLang
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          translated_text: `[${targetLang}] Xin chào kiểm thử dịch`,
        }),
      });
    });

    const messagePage = new MessagePage(page);
    const uniqueText = `Translate toggle test ${Date.now()}`;
    await messagePage.sendMessageInCurrentChannel(uniqueText);

    const translatedMarker = 'Xin chào kiểm thử dịch';
    const msgLocator = page
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: new RegExp(`${uniqueText}|${translatedMarker}`) })
      .last();
    await expect(msgLocator).toBeVisible({ timeout: 10000 });

    const translateItem = page
      .locator('[data-e2e="chat-message_action_modal-button-base"]')
      .filter({ hasText: /Translate Message|Dịch tin nhắn/i })
      .first();

    await expect(async () => {
      await page.keyboard.press('Escape').catch(() => {});
      await messagePage.openMessageActions(msgLocator);
      await expect(translateItem).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 12000, intervals: [500, 1000] });

    await translateItem.click();
    await page.keyboard.press('Escape').catch(() => {});

    const translationBox = msgLocator.locator('[data-testid="message-translation"]').first();
    await expect(translationBox).toBeVisible({ timeout: 10000 });
    await expect(msgLocator).toContainText(translatedMarker, { timeout: 10000 });

    await AllureReporter.step('Toggle Show original and Show translation', async () => {
      const showOriginalBtn = translationBox
        .locator('button')
        .filter({ hasText: /Show original|Hiển thị bản gốc/i })
        .first();
      await expect(showOriginalBtn).toBeVisible({ timeout: 5000 });
      await showOriginalBtn.click();
      await expect(msgLocator).toContainText(uniqueText);

      const showTranslationBtn = translationBox
        .locator('button')
        .filter({ hasText: /Show translation|Hiển thị bản dịch/i })
        .first();
      await expect(showTranslationBtn).toBeVisible({ timeout: 5000 });
      await showTranslationBtn.click();
      await expect(msgLocator).toContainText(translatedMarker);
    });

    await AllureReporter.step('Change target language and copy translation', async () => {
      const langSelect = translationBox.locator('select').first();
      await expect(langSelect).toBeVisible({ timeout: 5000 });
      const options = await langSelect.locator('option').allTextContents();
      expect(options.length).toBeGreaterThan(1);

      const secondOptionValue = await langSelect.locator('option').nth(1).getAttribute('value');
      if (secondOptionValue) {
        await langSelect.selectOption(secondOptionValue);
        await expect(msgLocator).toContainText(`[${secondOptionValue}]`, { timeout: 10000 });
      }

      const copyBtn = translationBox
        .locator('button[aria-label*="Copy"], button[aria-label*="Sao chép"]')
        .first();
      await expect(copyBtn).toBeVisible({ timeout: 5000 });
      await copyBtn.click();
    });
  });

  test('TC03: Verify spoiler message does not expose Translate Message in context menu (PR #14329)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({
      tag: ['channel-message', 'translation', 'spoiler', 'pr-14329'],
    });

    const messagePage = new MessagePage(page);
    const uniqueSpoiler = `spoiler secret ${Date.now()}`;
    const spoilerText = `||${uniqueSpoiler}||`;
    const composer = page
      .locator('[data-e2e="mention-input"], [contenteditable="true"], div[role="textbox"]')
      .first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.click();
    await composer.fill(spoilerText);
    await composer.press('Enter');

    const msgLocator = page
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: uniqueSpoiler })
      .last();
    await expect(msgLocator).toBeVisible({ timeout: 10000 });

    await messagePage.openMessageActions(msgLocator);
    await expect(
      page
        .locator('[data-e2e="chat-message_action_modal-button-base"]')
        .filter({ hasText: /^Copy Text$/i })
    ).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/Translate Message|Dịch tin nhắn/i)).toHaveCount(0);
    await page.keyboard.press('Escape');
  });

  test('translation display state resets after channel change and logout', async ({ page }) => {
    await AllureReporter.addLabels({
      tag: ['channel-message', 'translation', 'channel-state', 'logout-reset'],
    });

    const uniqueText = `Hello translation reset ${Date.now().toString(36)}`;
    const messagePage = new MessagePage(page);
    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await clanPage.openChannelByName('general');
    await messagePage.sendMessageInCurrentChannel(uniqueText);

    let message = page.locator('[data-e2e="message-item"]').filter({ hasText: uniqueText }).last();
    await expect(message).toBeVisible({ timeout: 10000 });
    await message.click({ button: 'right' });
    const translateItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /Translate Message|Dịch tin nhắn/i })
      .first();
    await expect(translateItem).toBeVisible({ timeout: 5000 });
    await translateItem.click();
    await page.keyboard.press('Escape').catch(() => {});

    const translationBox = message.locator('[data-testid="message-translation"]').first();
    await expect(translationBox).toBeVisible({ timeout: 10000 });

    const otherChannel = `translation-${Date.now().toString(36)}`;
    expect(await clanPage.createNewChannel(ChannelType.TEXT, otherChannel)).toBe(true);
    await clanPage.openChannelByName('general');
    await page.waitForTimeout(1000);
    message = page.locator('[data-e2e="message-item"]').filter({ hasText: uniqueText }).last();
    if (!(await message.isVisible({ timeout: 5000 }).catch(() => false))) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await clanPage.openChannelByName('general');
    }
    await expect(message).toBeVisible({ timeout: 10000 });
    await expect(message.locator('[data-testid="message-translation"]')).toBeVisible({
      timeout: 10000,
    });

    const profilePage = new ProfilePage(page);
    await profilePage.clickLogout().catch(() => false);
    await AuthHelper.logout(page);
    const authenticatedCredentials = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), authenticatedCredentials);

    message = page.locator('[data-e2e="message-item"]').filter({ hasText: uniqueText }).last();
    await expect(message).toBeVisible({ timeout: 10000 });
    await expect(message.locator('[data-testid="message-translation"]')).toHaveCount(0);
  });
});
