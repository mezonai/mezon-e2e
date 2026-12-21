import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { MessagePage } from '@/pages/MessagePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { FileSizeTestHelpers } from '@/utils/uploadFileHelpers';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Forward Media Without Channel Folder (PR #14364)', () => {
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

  test('TC01: Verify forwarding a media message completes without false error toast (PR #14364)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['forward', 'media', 'toast', 'pr-14364'] });

    const clanPage = new ClanPage(page);
    const messagePage = new MessagePage(page);
    const fileHelpers = new FileSizeTestHelpers(page);
    await clanPage.closeAllModals();

    const imagePath = await fileHelpers.createFileWithSize('forward_media_test', 20 * 1024, 'png');
    await fileHelpers.uploadFileDefault(imagePath);

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.press('Enter');

    const mediaMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ has: page.locator('img') })
      .last();
    await expect(mediaMsg).toBeVisible({ timeout: 15000 });

    await mediaMsg.click({ button: 'right' });
    const forwardBtn = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /^Forward|Chuyển tiếp/i })
      .first();
    await expect(forwardBtn).toBeVisible({ timeout: 5000 });
    await forwardBtn.click();

    await expect(page.locator('[data-e2e="modal-forward_message"]').first()).toBeVisible({
      timeout: 5000,
    });
    await messagePage.forwardMessageToChannel('general');

    // No false error toast should appear
    const errorToast = page.locator('.Toastify__toast--error').first();
    await expect(errorToast).toHaveCount(0);
  });
});
