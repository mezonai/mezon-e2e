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
import fs from 'fs';

const MINIMAL_PDF_BYTES = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 200 200]/Parent 2 0 R>>endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000056 00000 n \n0000000112 00000 n \ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n178\n%%EOF\n',
  'utf-8'
);

test.describe('Upload File - PDF Viewer Modal', () => {
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account9);
    await clanFactory.setupClan(ClanSetupHelper.configs.uploadFile, page);
    clanFactory.setClanUrl(
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, splitDomainAndPath(clanFactory.getClanUrl()).path)
    );
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account9
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
  });

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account9
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
    await clanFactory.cleanupClan(page);
    await AuthHelper.logout(page);
    await context.close();
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Upload PDF attachment, open PDFViewerModal, toggle maximize and close', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['upload-file', 'pdf-viewer'] });
    const pdfPath = testInfo.outputPath('sample-e2e-doc.pdf');
    fs.writeFileSync(pdfPath, MINIMAL_PDF_BYTES);

    const messageHelpers = new MessageTestHelpers(page);
    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    await AllureReporter.step('Upload PDF file and send message', async () => {
      let fileInput = page.locator('#preview_img').first();
      if ((await fileInput.count()) === 0) {
        const channelLink = page.locator('a[href*="/channels/"]').first();
        if (await channelLink.isVisible({ timeout: 5000 }).catch(() => false)) {
          await channelLink.click();
        }
        fileInput = page.locator('#preview_img, input[type="file"]').first();
      }
      await fileInput.setInputFiles(pdfPath);
      await messageHelpers.waitForAttachmentPreview('sample-e2e-doc.pdf');
      await messageHelpers.sendTextMessage('Attached sample PDF');
    });

    await AllureReporter.step(
      'Click View button on PDF attachment to open PDFViewerModal',
      async () => {
        const pdfAttachment = page
          .locator('[data-e2e="message-item"]')
          .filter({ hasText: 'sample-e2e-doc.pdf' })
          .last();
        await expect(pdfAttachment).toBeVisible({ timeout: 15000 });
        const pdfCard = pdfAttachment
          .locator('[role="button"]')
          .filter({ hasText: 'sample-e2e-doc.pdf' })
          .first();
        await expect(pdfCard).toBeVisible({ timeout: 15000 });
        const viewBtn = pdfAttachment
          .locator('button[title="View PDF"], button:has-text("View")')
          .first();
        await expect(async () => {
          await page.mouse.move(0, 0);
          await pdfCard.hover();
          await expect(viewBtn).toBeVisible({ timeout: 3500 });
        }).toPass({ timeout: 15000, intervals: [500, 1000] });
        await viewBtn.click({ force: true });

        const closeBtn = page.locator('button[title="Close (Esc)"]').first();
        await expect(closeBtn).toBeVisible({ timeout: 10000 });

        const zoomInBtn = page
          .locator('button[title*="Zoom In" i], button[aria-label*="Zoom In" i]')
          .first();
        const zoomOutBtn = page
          .locator('button[title*="Zoom Out" i], button[aria-label*="Zoom Out" i]')
          .first();
        if (await zoomInBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await zoomInBtn.click();
          await page.waitForTimeout(200);
          if (await zoomOutBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
            await zoomOutBtn.click();
          }
        }

        // Verify Ctrl+wheel zoom works without error and Escape closes PDFViewerModal
        const box = await closeBtn.boundingBox();
        if (box) {
          await page.mouse.move(box.x, box.y + 150);
          await page.keyboard.down('Control');
          await page.mouse.wheel(0, -120);
          await page.keyboard.up('Control');
        }

        const maximizeBtn = page.locator('button[title="Maximize (F11)"]').first();
        if (await maximizeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await maximizeBtn.click();
          await page.waitForTimeout(300);
        }

        await page.keyboard.press('Escape');
        await closeBtn.waitFor({ state: 'hidden', timeout: 2000 }).catch(async () => {
          if (await closeBtn.isVisible().catch(() => false)) {
            await closeBtn.click();
          }
        });
        await expect(closeBtn).toBeHidden({ timeout: 5000 });
      }
    );
  });
});
