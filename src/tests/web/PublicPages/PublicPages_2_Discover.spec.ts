import { AllureConfig, TestSetups } from '@/config/allure.config';
import { WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { expect, test } from '@playwright/test';

const DISCOVER_PRODUCT_ROUTES = [
  '/clans',
  '/clanworld',
  '/apps',
  '/integrations',
  '/aiagent',
  '/aigeneration',
  '/mezondong',
] as const;

const DISCOVER_FEATURE_ROUTES = [
  '/organize',
  '/customize',
  '/fastmessage',
  '/mobile-download',
] as const;

const DISCOVER_INFO_ROUTES = [
  '/about',
  '/contact-us',
  '/brand-center',
  '/terms-of-service',
  '/privacy-policy',
] as const;

test.describe('Public & Discover Portals - Route Rendering & Content Verification', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.PLATFORM_COMPATIBILITY,
      subSuite: AllureConfig.SubSuites.NAVIGATION,
      story: 'Discover Public Routes',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  async function verifyDiscoverRoutes(page: any, routes: readonly string[]) {
    for (const route of routes) {
      await AllureReporter.step(`Verify route ${route} renders without error`, async () => {
        const targetUrl = `${WEBSITE_CONFIGS.MEZON.baseURL.replace(/\/$/, '')}${route}`;
        const response = await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
        if (response) {
          expect(response.status()).toBeLessThan(500);
        }
        await page.locator('body').waitFor({ state: 'visible', timeout: 10000 });
        await expect
          .poll(async () => (await page.locator('body').innerText()).trim().length, {
            timeout: 10000,
          })
          .toBeGreaterThan(20);
      });
    }
  }

  test('TC01: Verify Discover product & community pages render cleanly', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'discover'] });
    await verifyDiscoverRoutes(page, DISCOVER_PRODUCT_ROUTES);
  });

  test('TC02: Verify Discover feature & mobile download pages render cleanly', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'discover'] });
    await verifyDiscoverRoutes(page, DISCOVER_FEATURE_ROUTES);
  });

  test('TC03: Verify Discover info, brand center & legal pages render cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'discover'] });
    await verifyDiscoverRoutes(page, DISCOVER_INFO_ROUTES);
  });
});
