import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Direct Message - Friends Tabs & Search Filtering', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: AllureConfig.SubSuites.DIRECT_MESSAGING,
      story: 'Friends Tab & Search Filter',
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

  test('TC01: Switching Friends tabs (All, Online, Pending, Block) and filtering by non-matching search query', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'friends-filter'] });

    await AllureReporter.step('Switch across All, Online, Pending, and Block tabs', async () => {
      for (const tabName of ['Online', 'Pending', 'Block', 'All']) {
        const tabBtn = page.getByRole('button', { name: new RegExp(`^${tabName}$`, 'i') }).first();
        await expect(tabBtn).toBeVisible({ timeout: 5000 });
        await tabBtn.click();
        await page.waitForTimeout(300);
      }
    });

    await AllureReporter.step(
      'Search non-existent friend and verify count updates to 0',
      async () => {
        const searchInput = page.locator('input[placeholder="Search"]').last();
        await expect(searchInput).toBeVisible({ timeout: 5000 });
        await searchInput.fill('zzz-nonexistent-friend-e2e-999');
        await page.waitForTimeout(400);

        await expect(page.getByText(/ALL - 0|No friends|Nothing here/i).first()).toBeVisible({
          timeout: 5000,
        });
        await searchInput.fill('');
      }
    );
  });
});
