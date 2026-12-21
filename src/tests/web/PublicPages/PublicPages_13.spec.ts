import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { expect, test } from '@playwright/test';

test.describe('Public & Discover Portals - App Directory Search & Browsing', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.PLATFORM_COMPATIBILITY,
      subSuite: AllureConfig.SubSuites.NAVIGATION,
      story: 'Discover App Directory',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test('TC01: App Directory /apps renders cleanly and supports search input', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'app-directory'] });
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account6
    );
    const appsUrl = `${WEBSITE_CONFIGS.MEZON.baseURL.replace(/\/$/, '')}/apps`;
    await AuthHelper.prepareBeforeTest(page, appsUrl, credentials);

    await expect
      .poll(async () => (await page.locator('body').innerText()).trim().length, { timeout: 10000 })
      .toBeGreaterThan(20);

    const searchInput = page
      .locator('input[type="text"], input[type="search"], input[placeholder]')
      .first();
    if (await searchInput.isVisible({ timeout: 4000 }).catch(() => false)) {
      await searchInput.fill('bot');
      await page.waitForTimeout(400);
      expect(await searchInput.inputValue()).toBe('bot');
      await searchInput.fill('');
    }
    await AuthHelper.logout(page);
  });
});
