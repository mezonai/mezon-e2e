import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

const SAMPLE_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

test.describe('Channel Messages - Thread Inbox Dedupe, Attachment Security, Media Modal & Token Card (PR #14300, #14313, #14282, #14306)', () => {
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

  test('TC01: Verify opening a thread from Inbox Topics does not duplicate thread in sidebar (PR #14300)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['thread', 'inbox', 'dedupe'] });

    const clanPage = new ClanPage(page);
    const threadName = `th-dedupe-${Date.now().toString(36).slice(-4)}`;

    await AllureReporter.step(`Create thread ${threadName}`, async () => {
      await clanPage.createThread(threadName);
    });

    await AllureReporter.step(
      'Open Inbox -> Topics and verify no duplicate thread entries in sidebar',
      async () => {
        const inboxBtn = page
          .locator('[data-e2e="chat-channel_message-header-button-inbox"]')
          .first();
        await expect(inboxBtn).toBeVisible({ timeout: 10000 });
        await inboxBtn.click();

        const tabs = page.locator('[data-e2e="chat-channel_message-inbox-action_tabs"]').first();
        await expect(tabs).toBeVisible({ timeout: 5000 });
        const topicsTab = tabs.getByText(/Topics/i).first();
        if (await topicsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
          await topicsTab.click();
        }
        await inboxBtn.click();

        const threadItems = page
          .locator('[data-e2e="clan_page-channel_list-item-name"]')
          .filter({ hasText: threadName });
        expect(await threadItems.count()).toBeLessThanOrEqual(1);
      }
    );
  });

  test('TC02: Verify Files panel opens and displays uploaded http(s) attachments safely (PR #14313)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['files', 'security', 'attachments'] });

    const messageHelper = new MessageTestHelpers(page);

    await AllureReporter.step('Upload sample text file to channel', async () => {
      const fileInput = page.locator('#preview_img, input[type="file"]').first();
      await fileInput.setInputFiles({
        name: 'test-attachment.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('attachment security test'),
      });
      const input = await messageHelper.findMessageInput();
      await input.click();
      await page.keyboard.press('Enter');
      await expect(
        page.locator('[data-e2e="message-item"]').filter({ hasText: 'test-attachment.txt' }).last()
      ).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step(
      'Open Channel Files header panel and verify attachment list',
      async () => {
        const filesBtn = page
          .locator('[data-e2e="chat-channel_message-header-button-file"]')
          .first();
        await expect(filesBtn).toBeVisible({ timeout: 10000 });
        await filesBtn.click();

        const fileItem = page
          .locator('[data-e2e="chat-channel_message-header-button-file-item"]')
          .first();
        await expect(fileItem).toBeVisible({ timeout: 10000 });
        await filesBtn.click();
      }
    );
  });

  test('TC03: Verify MediaImageModal fits cleanly inside Desktop viewport (PR #14282)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['media-modal', 'desktop', 'responsive'] });

    await page.setViewportSize({ width: 1280, height: 720 });
    const messageHelper = new MessageTestHelpers(page);
    const fs = await import('fs');
    const imgPath = testInfo.outputPath('desktop-sample.png');
    fs.writeFileSync(imgPath, SAMPLE_PNG_BUFFER);

    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(imgPath);
    await page.waitForTimeout(1500);
    const caption = `desktop-img-${Date.now()}`;
    await messageHelper.sendTextMessage(caption);

    const msgItem = page.locator('[data-e2e="message-item"]').filter({ hasText: caption }).last();
    await expect(msgItem).toBeVisible({ timeout: 15000 });
    const modalOverlay = page
      .locator(
        'div.fixed.top-0.left-0[class*="z-50"], div.fixed.inset-0[class*="z-"], [role="dialog"]'
      )
      .filter({ has: page.locator('img') })
      .last();
    await expect(async () => {
      const msgImg = msgItem
        .locator('img:not([data-e2e="avatar-image"]):not([alt="emoji"])')
        .first();
      await expect(msgImg).toBeVisible({ timeout: 3000 });
      await msgImg.click({ force: true });
      await expect(modalOverlay).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 20000, intervals: [1000, 1500] });

    const modalImg = modalOverlay.locator('img').first();
    await expect(modalImg).toBeVisible({ timeout: 10000 });
    const box = await modalImg.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(1280);
    expect(box!.height).toBeLessThanOrEqual(720);
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC04: Verify MediaImageModal fits cleanly inside Mobile viewport without horizontal overflow (PR #14282)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['media-modal', 'mobile', 'responsive'] });

    await page.setViewportSize({ width: 390, height: 844 });
    const messageHelper = new MessageTestHelpers(page);
    const fs = await import('fs');
    const imgPath = testInfo.outputPath('mobile-sample.png');
    fs.writeFileSync(imgPath, SAMPLE_PNG_BUFFER);

    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(imgPath);
    await page.waitForTimeout(1500);
    const caption = `mobile-img-${Date.now()}`;
    await messageHelper.sendTextMessage(caption);

    const msgItem = page.locator('[data-e2e="message-item"]').filter({ hasText: caption }).last();
    await expect(msgItem).toBeVisible({ timeout: 15000 });
    const modalOverlay = page
      .locator(
        'div.fixed.top-0.left-0[class*="z-50"], div.fixed.inset-0[class*="z-"], [role="dialog"]'
      )
      .filter({ has: page.locator('img') })
      .last();
    await expect(async () => {
      const msgImg = msgItem
        .locator('img:not([data-e2e="avatar-image"]):not([alt="emoji"])')
        .first();
      await expect(msgImg).toBeVisible({ timeout: 3000 });
      await msgImg.click({ force: true });
      await expect(modalOverlay).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 20000, intervals: [1000, 1500] });

    const modalImg = modalOverlay.locator('img').first();
    await expect(modalImg).toBeVisible({ timeout: 10000 });
    const box = await modalImg.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(390);
    await page.keyboard.press('Escape').catch(() => {});
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('TC05: Verify Send Token modal opens from Short Profile cleanly (PR #14306)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['send-token', 'short-profile', 'regression'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const memberItem = page.locator('[data-e2e="clan_page-secondary_side_bar-member"]').first();
    if (!(await memberItem.isVisible({ timeout: 2000 }).catch(() => false))) {
      const membersBtn = page
        .locator('[data-e2e="chat-channel_message-header-button-member"]')
        .or(page.getByRole('button', { name: /^Members$/i }))
        .first();
      await expect(membersBtn).toBeVisible({ timeout: 10000 });
      await membersBtn.click();
    }
    await expect(memberItem).toBeVisible({ timeout: 10000 });
    await memberItem.click();

    const shortProfileName = page.locator('[data-e2e="short_profile-display_name"]').first();
    await expect(shortProfileName).toBeVisible({ timeout: 5000 });

    const sendTokenBtn = page
      .locator('[data-e2e="short_profile-action-button-status"]')
      .filter({ hasText: /Send Token|Transfer|Chuyển Token/i })
      .first();
    if (await sendTokenBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await sendTokenBtn.click();
      const amountInput = page
        .locator(
          '[data-e2e*="send_token"] input, input[placeholder*="amount" i], input[type="number"]'
        )
        .first();
      await expect(amountInput).toBeVisible({ timeout: 5000 });
    }
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC05: Verify composer AttachmentPreviewThumbnail renders compact box and can be removed (PR #14159)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['attachment-preview', 'composer', 'pr-14159'] });

    const fs = await import('fs');
    const imgName = 'preview-size-sample.png';
    const imgPath = testInfo.outputPath(imgName);
    fs.writeFileSync(imgPath, SAMPLE_PNG_BUFFER);

    const fileInput = page.locator('#preview_img, input[type="file"]').first();
    await fileInput.setInputFiles(imgPath);

    const previewBox = page.locator(`div[title="${imgName}"]`).first();
    await expect(previewBox).toBeVisible({ timeout: 10000 });

    const box = await previewBox.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(40);
    expect(box!.width).toBeLessThanOrEqual(120);
    expect(box!.height).toBeGreaterThan(40);
    expect(box!.height).toBeLessThanOrEqual(120);

    const removeBtn = previewBox
      .locator('xpath=..')
      .locator('button[title*="Remove" i], button')
      .first();
    await expect(removeBtn).toBeVisible({ timeout: 5000 });
    await removeBtn.click();
    await expect(previewBox).toBeHidden({ timeout: 5000 });
  });

  test('TC06: Verify failed attachment upload shows Retry button and retries without duplicating message (PR #14358)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['attachment-retry', 'duplicate-messages', 'pr-14358'] });

    const fs = await import('fs');
    const imgName = 'retry-upload-sample.png';
    const imgPath = testInfo.outputPath(imgName);
    fs.writeFileSync(imgPath, SAMPLE_PNG_BUFFER);

    let failPutUpload = true;
    const abortPutHandler = async (route: import('@playwright/test').Route) => {
      if (failPutUpload && route.request().method() === 'PUT') {
        await route.abort('failed');
        return;
      }
      await route.continue();
    };
    await page.route('**/*', abortPutHandler);

    try {
      const fileInput = page.locator('#preview_img, input[type="file"]').first();
      await fileInput.setInputFiles(imgPath);
      await expect(page.locator(`div[title="${imgName}"]`).first()).toBeVisible({ timeout: 10000 });

      const caption = `retry-upload-${Date.now()}`;
      const messageHelper = new MessageTestHelpers(page);
      await messageHelper.sendTextMessage(caption);

      const matchingMessages = page.locator('[data-e2e="message-item"]').filter({
        hasText: caption,
      });
      const msgItem = matchingMessages.last();
      await expect(msgItem).toBeVisible({ timeout: 15000 });
      await expect(msgItem.getByText(/File upload failed/i)).toBeVisible({ timeout: 15000 });

      const retryBtn = msgItem.getByRole('button', { name: /^Retry$/i });
      await expect(retryBtn).toBeVisible({ timeout: 5000 });

      failPutUpload = false;
      await retryBtn.click();

      await expect(retryBtn).toBeHidden({ timeout: 15000 });
      await expect(msgItem.getByText(/File upload failed/i)).toBeHidden({ timeout: 15000 });
      await expect(
        msgItem.locator('img:not([data-e2e="avatar-image"]):not([alt="emoji"])').first()
      ).toBeVisible({ timeout: 15000 });
      await expect(matchingMessages).toHaveCount(1);
    } finally {
      await page.unroute('**/*', abortPutHandler);
    }
  });
});
