import { AllureConfig, TestSetups } from '@/config/allure.config';
import { WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { expect, test } from '@playwright/test';

test.describe('Public & Discover Portals - Landing Page Navigation', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.PLATFORM_COMPATIBILITY,
      subSuite: AllureConfig.SubSuites.NAVIGATION,
      story: 'Landing Page Navigation',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test('TC01: Unauthenticated landing page renders hero content and primary navigation actions', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'landing-page', 'navigation'] });

    const baseUrl = WEBSITE_CONFIGS.MEZON.baseURL;
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });

    await expect
      .poll(async () => (await page.locator('body').innerText()).trim().length, { timeout: 10000 })
      .toBeGreaterThan(20);

    const primaryAction = page
      .locator('a, button')
      .filter({ hasText: /Login|Open Mezon|Discover|Download|Get Started/i })
      .first();
    await expect(primaryAction).toBeVisible({ timeout: 10000 });
  });
});
