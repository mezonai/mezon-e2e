import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { AuthHelper } from '@/utils/authHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';
import fs from 'fs';

test.describe('Upload file - resume after reload', () => {
  const credentials = AccountCredentials.account5;
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.uploadFile4,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('a pending attachment resumes and finishes after reloading within ten minutes', async ({
    page,
  }, testInfo) => {
    const fileName = `resume-${Date.now().toString(36)}.bin`;
    const filePath = testInfo.outputPath(fileName);
    fs.writeFileSync(filePath, Buffer.alloc(8 * 1024 * 1024, 0x6d));

    let putAttempts = 0;
    let notifyFirstPutStarted!: () => void;
    let releaseFirstPut!: () => void;
    const firstPutStarted = new Promise<void>(resolve => {
      notifyFirstPutStarted = resolve;
    });
    const firstPutGate = new Promise<void>(resolve => {
      releaseFirstPut = resolve;
    });

    await page.route('**/*', async route => {
      if (route.request().method() !== 'PUT') {
        await route.continue();
        return;
      }

      putAttempts += 1;
      if (putAttempts === 1) {
        notifyFirstPutStarted();
        await firstPutGate;
        await route.abort().catch(() => {});
        return;
      }

      await route.continue();
    });

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const marker = `ResumeAfterReload_${Date.now().toString(36)}`;
    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(filePath);
    await messageHelpers.sendTextMessage(marker);
    await firstPutStarted;

    const reload = page.reload({ waitUntil: 'domcontentloaded' });
    releaseFirstPut();
    await reload;

    const message = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: marker })
      .last();
    await expect(message).toBeVisible({ timeout: 15000 });
    await expect(message).toContainText(fileName, { timeout: 60000 });
    await expect.poll(() => putAttempts, { timeout: 20000 }).toBeGreaterThanOrEqual(2);
    await expect(
      message.locator('[data-e2e*="uploading"], [aria-label*="uploading" i]')
    ).toHaveCount(0, { timeout: 60000 });
  });

  test('a pending attachment older than ten minutes is not resumed after reload', async ({
    page,
  }, testInfo) => {
    const fileName = `expired-resume-${Date.now().toString(36)}.bin`;
    const filePath = testInfo.outputPath(fileName);
    fs.writeFileSync(filePath, Buffer.alloc(4 * 1024 * 1024, 0x6e));

    await page.clock.install();

    let putAttempts = 0;
    await page.route('**/*', async route => {
      if (route.request().method() !== 'PUT') {
        await route.continue();
        return;
      }
      putAttempts += 1;
      await route.abort().catch(() => {});
    });

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const marker = `ExpiredResume_${Date.now().toString(36)}`;
    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(filePath);
    await messageHelpers.sendTextMessage(marker);

    await page.clock.fastForward(11 * 60 * 1000);
    const attemptsBeforeReload = putAttempts;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    expect(putAttempts).toBe(attemptsBeforeReload);
  });
});
