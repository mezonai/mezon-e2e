import { AllureConfig, TestSetups } from '@/config/allure.config';
import { WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { expect, test } from '@playwright/test';

test.describe('Public & Discover Portals - Talk To Us Widget & Breakpoint (PR #14348, #14350)', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.PLATFORM_COMPATIBILITY,
      subSuite: AllureConfig.SubSuites.NAVIGATION,
      story: 'Talk To Us Quick Chat Widget',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test('TC01: Verify Talk To Us widget syncs with mobile menu breakpoint (< 1024px vs >= 1024px) (PR #14348)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'discover', 'talk-to-us', 'pr-14348'] });

    const targetUrl = `${WEBSITE_CONFIGS.MEZON.baseURL.replace(/\/$/, '')}/clans`;

    await AllureReporter.step('Desktop viewport (>= 1024px) hides Talk To Us widget', async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
      const widget = page.locator('[data-testid="talk-to-us-widget"]').first();
      await expect(widget).toBeHidden({ timeout: 10000 });
    });

    await AllureReporter.step(
      'Mobile viewport (< 1024px) shows widget and opens quick chat panel',
      async () => {
        await page.setViewportSize({ width: 390, height: 844 });
        const widget = page.locator('[data-testid="talk-to-us-widget"]').first();
        await expect(widget).toBeVisible({ timeout: 10000 });

        const launcherBtn = widget.locator('button').first();
        await launcherBtn.click();

        const panel = page.locator('[data-testid="talk-to-us-panel"]').first();
        await expect(panel).toBeVisible({ timeout: 5000 });
      }
    );
  });
});
