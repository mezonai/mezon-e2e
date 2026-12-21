import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Direct Message - Find or Start a Conversation Modal', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: AllureConfig.SubSuites.DIRECT_MESSAGING,
      story: 'Conversation Quick Search',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account6
    );
    await AuthHelper.prepareBeforeTest(
      page,
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
      credentials
    );
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Clicking Find or start a conversation opens search modal, filters, and closes on Escape', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'conversation-search'] });

    await AllureReporter.step('Click Find or start a conversation input', async () => {
      const trigger = page
        .locator(
          'input[placeholder*="Find or start a conversation" i], button:has-text("Find or start a conversation")'
        )
        .first();
      await expect(trigger).toBeVisible({ timeout: 5000 });
      await trigger.click();
    });

    await AllureReporter.step('Type query inside modal and dismiss with Escape', async () => {
      const modalOverlay = page.locator('div[class*="bg-modal-overlay"]').last();
      await expect(modalOverlay).toBeVisible({ timeout: 5000 });

      const modalInput = modalOverlay.locator('input').first();
      await expect(modalInput).toBeVisible({ timeout: 3000 });
      await modalInput.fill('zzz-no-conversation-999');
      await page.waitForTimeout(400);
      expect(await modalInput.inputValue()).toBe('zzz-no-conversation-999');

      await page.keyboard.press('Escape');
      await expect(modalOverlay).toBeHidden({ timeout: 5000 });
    });
  });
});
