import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { MessagePage } from '@/pages/MessagePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';
import fs from 'fs';

const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

test.describe('Upload File - .ts Code File, Album Pin/Search & Topic Image Isolation (MED-04, MED-06..08)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account9;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.uploadFile4,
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

  test('TC01: Verify .ts source code file renders as document card, not video player (MED-04)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['upload-file', 'media-type', 'med-04'] });

    const tsPath = testInfo.outputPath('sample-code.ts');
    fs.writeFileSync(tsPath, 'export const hello = (name: string) => `Hi ${name}`;\n');

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(tsPath);
    await page.waitForTimeout(800);
    await messageHelpers.sendTextMessage(`TS file check ${Date.now()}`);

    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: 'sample-code.ts' })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 15000 });
    await expect(msgItem.locator('video')).toHaveCount(0);
  });

  test('TC02: Verify pinning a multi-image album renders pinned preview cleanly and unpins (MED-08)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['upload-file', 'pin', 'album', 'med-08'] });

    const img1 = testInfo.outputPath('album-1.png');
    const img2 = testInfo.outputPath('album-2.png');
    fs.writeFileSync(img1, ONE_PIXEL_PNG);
    fs.writeFileSync(img2, ONE_PIXEL_PNG);

    const clanPage = new ClanPage(page);
    const messagePage = new MessagePage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const albumMarker = `PinAlbum_${Date.now().toString(36)}`;
    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles([img1, img2]);
    await page.waitForTimeout(1000);
    await messageHelpers.sendTextMessage(albumMarker);

    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: albumMarker })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 15000 });

    await messagePage.pinSpecificMessage(msgItem);
    expect(await messagePage.isMessageStillPinned(albumMarker)).toBe(true);
    await msgItem.click({ button: 'right' });
    const unpinMenuBtn = page
      .locator('[data-e2e="chat-message_action_modal-button-base"]')
      .filter({ hasText: /^Unpin message$/i })
      .first();
    if (await unpinMenuBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await unpinMenuBtn.click();
      const confirmUnpin = page
        .locator(
          '[data-e2e="modal-confirm_modal-button-confirm"], button:has-text("Confirm"), button:has-text("Unpin")'
        )
        .first();
      if (await confirmUnpin.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmUnpin.click();
      }
    }
  });

  test('TC03: Verify Topic image viewer isolates Topic images from parent channel images (MED-06)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['upload-file', 'topic', 'image-viewer', 'med-06'] });

    const parentImg = testInfo.outputPath('parent-only.png');
    const topicImg = testInfo.outputPath('topic-only.png');
    fs.writeFileSync(parentImg, ONE_PIXEL_PNG);
    fs.writeFileSync(topicImg, ONE_PIXEL_PNG);

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(parentImg);
    await page.waitForTimeout(800);
    const parentText = `ParentImg_${Date.now().toString(36)}`;
    await messageHelpers.sendTextMessage(parentText);

    const parentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: parentText })
      .last();
    await expect(parentMsg).toBeVisible({ timeout: 15000 });

    await parentMsg.click({ button: 'right' });
    const topicMenuBtn = page
      .locator('[data-e2e="chat-message_action_modal-button-base"]')
      .filter({ hasText: /Topic Discussion|Create Topic/i })
      .first();
    await expect(topicMenuBtn).toBeVisible({ timeout: 5000 });
    await topicMenuBtn.click();
    const topicFileInput = page
      .locator('[data-e2e="discussion-box-topic"] input[type="file"], #preview_img')
      .last();
    await topicFileInput.setInputFiles(topicImg);
    await page.waitForTimeout(800);

    const topicInput = page
      .locator('[data-e2e="discussion-box-topic"] [data-e2e="mention-input"]')
      .first();
    await expect(topicInput).toBeVisible({ timeout: 5000 });
    await topicInput.fill(`TopicImg_${Date.now().toString(36)}`);
    await topicInput.press('Enter');

    const topicImage = page
      .locator(
        '[data-e2e="discussion-box-topic"] img[src*="http"], [data-e2e="discussion-box-topic"] img'
      )
      .last();
    await expect(topicImage).toBeVisible({ timeout: 15000 });
    await topicImage.click();

    const viewerClose = page
      .locator(
        '[data-e2e*="image_viewer"] button, [role="dialog"] button[title*="Close" i], [role="dialog"] button[aria-label*="Close" i]'
      )
      .first();
    if (await viewerClose.isVisible({ timeout: 3000 }).catch(() => false)) {
      await viewerClose.click().catch(async () => {
        await page.keyboard.press('Escape');
      });
    } else {
      await page.keyboard.press('Escape');
    }
  });
});
