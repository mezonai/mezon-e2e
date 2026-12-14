import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { FileSizeTestHelpers } from '@/utils/uploadFileHelpers';
import { expect, test } from '@playwright/test';

test.describe('Thread Management - Media Upload, Reply & Message Actions', () => {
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

  test('TC01: Verify uploading an image inside a Thread renders cleanly (PR #14361)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['thread', 'upload', 'media', 'pr-14361'] });

    const clanPage = new ClanPage(page);
    const fileHelpers = new FileSizeTestHelpers(page);
    await expect(page.locator(generateE2eSelector('mention.input')).first()).toBeVisible({
      timeout: 15000,
    });

    const threadName = `th-media-${Date.now().toString(36)}`;
    await clanPage.createThread(threadName);

    const imagePath = await fileHelpers.createFileWithSize('thread_img', 16 * 1024, 'png');
    const threadFileInput = page.locator('input[type="file"]').last();
    await threadFileInput.setInputFiles(imagePath);

    const threadComposer = page.locator(generateE2eSelector('mention.input')).last();
    await expect(threadComposer).toBeVisible({ timeout: 5000 });
    await threadComposer.press('Enter');

    await expect(page.locator('img:visible').last()).toBeVisible({ timeout: 15000 });
  });

  test('TC02: Verify replying to a message inside a Thread renders quote cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['thread', 'reply'] });

    const clanPage = new ClanPage(page);
    const threadName = `th-reply-${Date.now().toString(36)}`;
    const firstText = `th-msg-1-${Date.now().toString(36)}`;
    await clanPage.createThread(threadName);

    const threadComposer = page.locator(generateE2eSelector('mention.input')).last();
    await expect(threadComposer).toBeVisible({ timeout: 5000 });
    await threadComposer.fill(firstText);
    await threadComposer.press('Enter');

    const threadMsg = page.getByText(firstText).last();
    await expect(threadMsg).toBeVisible({ timeout: 10000 });
    await threadMsg.click({ button: 'right' });

    const replyItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /^Reply|Trả lời/i })
      .first();
    await expect(replyItem).toBeVisible({ timeout: 5000 });
    await replyItem.click();

    const replyText = `th-reply-body-${Date.now().toString(36)}`;
    await threadComposer.fill(replyText);
    await threadComposer.press('Enter');

    await expect(page.getByText(replyText).last()).toBeVisible({ timeout: 10000 });
  });

  test('TC03: Verify editing a message inside a Thread updates its content', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['thread', 'edit-message'] });

    const clanPage = new ClanPage(page);
    const threadName = `th-edit-${Date.now().toString(36)}`;
    const origText = `th-orig-${Date.now().toString(36)}`;
    const editedText = `th-edited-${Date.now().toString(36)}`;
    await clanPage.createThread(threadName);

    const threadComposer = page.locator(generateE2eSelector('mention.input')).last();
    await expect(threadComposer).toBeVisible({ timeout: 5000 });
    await threadComposer.fill(origText);
    await threadComposer.press('Enter');

    const threadMsg = page.getByText(origText).last();
    await expect(threadMsg).toBeVisible({ timeout: 10000 });
    await threadMsg.click({ button: 'right' });

    const editItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /^Edit Message|Edit|Chỉnh sửa/i })
      .first();
    await expect(editItem).toBeVisible({ timeout: 5000 });
    await editItem.click();

    const editBox = page.locator('[contenteditable="true"], textarea').last();
    await expect(editBox).toBeVisible({ timeout: 5000 });
    await editBox.fill(editedText);
    await page.keyboard.press('Enter');

    await expect(page.getByText(editedText).last()).toBeVisible({ timeout: 10000 });
  });
});
