import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Scroll To Bottom After Deleting Newest Message (PR #14512)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account1;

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

  test('Verify scrolling down reaches the end after the newest message is deleted (MEZON-695)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-message', 'scroll', 'delete', 'pr-14512'] });

    const clanPage = new ClanPage(page);
    const messageHelper = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const unique = Date.now().toString(36).slice(-5);
    const prevLastText = `scroll-prev-${unique}`;
    const newestText = `scroll-newest-${unique}`;

    await AllureReporter.step('Send messages and verify newest message at bottom', async () => {
      for (let i = 1; i <= 6; i++) {
        await messageHelper.sendTextMessage(`scroll-filler-${unique}-${i}`);
      }
      await messageHelper.sendTextMessage(prevLastText);
      await messageHelper.sendTextMessage(newestText);
      await expect(page.getByText(newestText).last()).toBeVisible({ timeout: 10000 });
    });

    await AllureReporter.step('Delete newest message and scroll to bottom', async () => {
      const newestMsg = page
        .locator(generateE2eSelector('message.item'))
        .filter({ hasText: newestText })
        .last();
      await newestMsg.click({ button: 'right' });
      const deleteItem = page
        .locator('[data-e2e*="message_action"][data-e2e*="delete"]')
        .or(page.getByText(/^Delete Message$/i))
        .first();
      await expect(deleteItem).toBeVisible({ timeout: 5000 });
      await deleteItem.click();
      const confirmDeleteBtn = page
        .locator(generateE2eSelector('modal.confirm_modal.button.confirm'))
        .or(page.getByRole('button', { name: /^Delete$/i }))
        .first();
      await expect(confirmDeleteBtn).toBeVisible({ timeout: 5000 });
      await confirmDeleteBtn.click();
      await expect(page.getByText(newestText)).toBeHidden({ timeout: 10000 });

      const messageContainer = page
        .locator('#message-container, [data-e2e*="message_list"]')
        .first();
      if (await messageContainer.isVisible().catch(() => false)) {
        await messageContainer.evaluate(el => {
          el.scrollTop = 0;
        });
        await messageContainer.evaluate(el => {
          el.scrollTop = el.scrollHeight;
        });
      }

      await expect(page.getByText(prevLastText).last()).toBeVisible({ timeout: 10000 });
    });
  });
});
