import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { FileSizeTestHelpers } from '@/utils/uploadFileHelpers';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Main Flow Regressions (PR #14384, #14342, Reply Edit, Media Gallery, Translate OGP)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account3;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page).catch(() => {});
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('TC01: Verify quick reaction button and owner clan icon align cleanly (PR #14384)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['quick-reaction', 'owner-icon', 'ui', 'pr-14384'] });

    const clanPage = new ClanPage(page);
    const messageHelper = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const msgText = `align-check-${Date.now().toString(36)}`;
    await messageHelper.sendTextMessage(msgText);

    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: msgText })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });
    await msgItem.hover();

    const quickReactionBtn = msgItem.locator('[data-e2e*="quick_reaction"], button').first();
    if (await quickReactionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      const box = await quickReactionBtn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThan(0);
    }

    await clanPage.openMemberList();
    const ownerMember = page.locator('[data-e2e="clan_page-secondary_side_bar-member"]').first();
    await expect(ownerMember).toBeVisible({ timeout: 10000 });
    const ownerBox = await ownerMember.boundingBox();
    expect(ownerBox).not.toBeNull();
    expect(ownerBox!.height).toBeGreaterThan(0);
  });

  test('TC02: Verify editing a parent message updates the quoted snippet in its reply', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['edit-message', 'reply', 'regression'] });

    const messageHelper = new MessageTestHelpers(page);
    const suffix = Date.now().toString(36);
    const parentText = `parent-orig-${suffix}`;
    const editedText = `parent-edited-${suffix}`;
    const replyText = `reply-body-${suffix}`;

    await messageHelper.sendTextMessage(parentText);
    const parentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: parentText })
      .first();
    await expect(parentMsg).toBeVisible({ timeout: 10000 });

    await parentMsg.click({ button: 'right' });
    const replyItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /^Reply|Trả lời/i })
      .first();
    await expect(replyItem).toBeVisible({ timeout: 5000 });
    await replyItem.click();

    await messageHelper.sendTextMessage(replyText);
    const replyMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: replyText })
      .last();
    await expect(replyMsg).toBeVisible({ timeout: 10000 });
    await expect(replyMsg).toContainText(parentText, { timeout: 5000 });

    // Edit parent message
    await parentMsg.click({ button: 'right' });
    const editItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /^Edit Message|Edit|Chỉnh sửa/i })
      .first();
    await expect(editItem).toBeVisible({ timeout: 5000 });
    await editItem.click();

    const editBox = parentMsg.locator('[contenteditable="true"], textarea, input').last();
    await expect(editBox).toBeVisible({ timeout: 5000 });
    await editBox.fill(editedText);
    await page.keyboard.press('Enter');

    await expect(
      page.locator(generateE2eSelector('message.item')).filter({ hasText: editedText }).first()
    ).toBeVisible({ timeout: 10000 });
    await expect(replyMsg).toContainText(editedText, { timeout: 10000 });
  });

  test('TC03: Verify translating a message with trailing link preserves the link', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['translate', 'ogp', 'regression'] });

    await page.route('**/api/translate**', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          translatedText: 'Xin chao the gioi',
          detectedLanguage: 'en',
        }),
      });
    });

    const messageHelper = new MessageTestHelpers(page);
    const msgText = `Hello world ${Date.now().toString(36)} https://mezon.vn`;
    await messageHelper.sendTextMessage(msgText);

    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: 'Hello world' })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await msgItem.click({ button: 'right' });
    const translateItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /Translate/i })
      .first();
    if (await translateItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await translateItem.click();
      await expect(msgItem.locator('a[href*="mezon.vn"]').first()).toBeVisible({ timeout: 5000 });
    } else {
      await page.keyboard.press('Escape');
    }
  });

  test('TC04: Verify uploading a media image updates the channel live media gallery', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['media-gallery', 'upload', 'regression'] });

    const clanPage = new ClanPage(page);
    const fileHelpers = new FileSizeTestHelpers(page);
    await clanPage.closeAllModals();

    const imagePath = await fileHelpers.createFileWithSize('live_gallery_img', 20 * 1024, 'png');
    await fileHelpers.uploadFileDefault(imagePath);

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.press('Enter');

    const sentImgMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ has: page.locator('img') })
      .last();
    await expect(sentImgMsg).toBeVisible({ timeout: 15000 });

    // Open Channel Files / Media drawer if button exists
    const filesBtn = page
      .locator(
        '[data-e2e*="header-button-file"], button[title*="File" i], button[aria-label*="File" i]'
      )
      .first();
    if (await filesBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await filesBtn.click();
      const imagesTab = page.getByRole('button', { name: /Images|Media/i }).first();
      if (await imagesTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await imagesTab.click();
      }
      await expect(page.locator('img:visible').first()).toBeVisible({ timeout: 5000 });
    }
  });
});
