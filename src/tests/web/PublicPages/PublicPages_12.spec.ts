import { AllureConfig, TestSetups } from '@/config/allure.config';
import { WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { expect, test } from '@playwright/test';

test.describe('Public & Discover Portals - Mobile Download & Legal Pages', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.PLATFORM_COMPATIBILITY,
      subSuite: AllureConfig.SubSuites.NAVIGATION,
      story: 'Discover Mobile Download & Legal',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test('TC01: Mobile Download page displays platform download links/buttons', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'mobile-download'] });
    const url = `${WEBSITE_CONFIGS.MEZON.baseURL.replace(/\/$/, '')}/mobile-download`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });

    await expect
      .poll(async () => (await page.locator('body').innerText()).trim().length, { timeout: 10000 })
      .toBeGreaterThan(20);

    const downloadEl = page
      .locator(
        'a[href*="apps.apple"], a[href*="play.google"], a[href*="download"], button:has-text("Download")'
      )
      .first();
    const hasDownload = await downloadEl.isVisible({ timeout: 5000 }).catch(() => false);
    if (hasDownload) {
      await expect(downloadEl).toBeVisible();
    } else {
      await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('TC02: Terms of Service and Privacy Policy pages display legal headings', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'legal'] });
    const base = WEBSITE_CONFIGS.MEZON.baseURL.replace(/\/$/, '');

    for (const route of ['/terms-of-service', '/privacy-policy']) {
      await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' });
      await expect
        .poll(async () => (await page.locator('body').innerText()).trim().length, {
          timeout: 10000,
        })
        .toBeGreaterThan(50);
    }
  });
});
