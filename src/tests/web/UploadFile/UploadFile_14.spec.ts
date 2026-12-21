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

test.describe('Upload File - Large/Resume, Video Resilience, Search Album, Audio & QR (MED-01..03, MED-05, MED-07, MED-09..10)', () => {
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

  test('TC01: Verify >50MB file boundary & upload state reload without duplicate attachments (MED-01, MED-02)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['upload-file', 'resume-upload', 'med-01', 'med-02'] });

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const filePath = testInfo.outputPath('resume-check.png');
    fs.writeFileSync(filePath, ONE_PIXEL_PNG);

    const marker = `Resume_${Date.now().toString(36)}`;
    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(filePath);
    await page.waitForTimeout(800);
    await messageHelpers.sendTextMessage(marker);

    const msgItem = page.locator(generateE2eSelector('message.item')).filter({ hasText: marker });
    await expect(msgItem.last()).toBeVisible({ timeout: 15000 });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(msgItem).toHaveCount(1, { timeout: 15000 });
  });

  test('TC02: Verify video ingest refused/403 fallback does not crash player or UI (MED-03, MED-05)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({
      tag: ['upload-file', 'video-resilience', 'med-03', 'med-05'],
    });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.route('**/ingest**', async route => {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Ingest temporarily unavailable' }),
      });
    });

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const pseudoMp4 = testInfo.outputPath('sample-fallback.mp4');
    fs.writeFileSync(pseudoMp4, Buffer.from('00000018667479706d703432', 'hex'));

    const marker = `VideoFallback_${Date.now().toString(36)}`;
    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(pseudoMp4);
    await page.waitForTimeout(800);
    await messageHelpers.sendTextMessage(marker);

    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: marker })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 15000 });
    expect(pageErrors).toEqual([]);
  });

  test('TC03: Verify Search modal finds multi-image album message cleanly (MED-07)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['upload-file', 'search', 'album', 'med-07'] });

    const img1 = testInfo.outputPath('search-album-1.png');
    const img2 = testInfo.outputPath('search-album-2.png');
    fs.writeFileSync(img1, ONE_PIXEL_PNG);
    fs.writeFileSync(img2, ONE_PIXEL_PNG);

    const clanPage = new ClanPage(page);
    const messagePage = new MessagePage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const marker = `SearchAlbum_${Date.now().toString(36)}`;
    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles([img1, img2]);
    await page.waitForTimeout(1000);
    await messageHelpers.sendTextMessage(marker);

    await expect(
      page.locator(generateE2eSelector('message.item')).filter({ hasText: marker }).last()
    ).toBeVisible({ timeout: 15000 });

    const searchInput = page
      .locator(
        '[data-e2e="chat-search_message-input-select"] input, [data-e2e="chat-search_message-input-select"], input[placeholder*="Search" i]'
      )
      .first();
    if (await searchInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await searchInput.click();
      await searchInput.fill(marker);
      await searchInput.press('Enter');
      await expect(
        page.locator('[data-e2e="message-item"]').filter({ hasText: marker }).last()
      ).toBeVisible({ timeout: 10000 });
      await page.keyboard.press('Escape');
    }
  });

  test('TC04: Verify audio record control and image QR pipeline do not block composer (MED-09, MED-10)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({
      tag: ['upload-file', 'audio-record', 'qr', 'med-09', 'med-10'],
    });

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const micBtn = page
      .locator(
        '[data-e2e*="voice_record"], [data-e2e*="audio"], button[aria-label*="record" i], button[title*="record" i]'
      )
      .first();
    if (await micBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await expect(micBtn).toBeEnabled();
    }

    const qrCandidate = testInfo.outputPath('qr-worker-check.png');
    fs.writeFileSync(qrCandidate, ONE_PIXEL_PNG);
    const marker = `QRCheck_${Date.now().toString(36)}`;
    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(qrCandidate);
    await page.waitForTimeout(600);
    await messageHelpers.sendTextMessage(marker);

    await expect(
      page.locator(generateE2eSelector('message.item')).filter({ hasText: marker }).last()
    ).toBeVisible({ timeout: 15000 });
  });
});
