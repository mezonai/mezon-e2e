import { AllureConfig, TestSetups } from '@/config/allure.config';
import { WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { expect, test } from '@playwright/test';

test.describe('Public & Discover Portals - Clans Search & Filter Interactions', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.PLATFORM_COMPATIBILITY,
      subSuite: AllureConfig.SubSuites.NAVIGATION,
      story: 'Discover Clans Search',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test('TC01: Discover /clans search input and verified filter update view without error', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'discover', 'search'] });
    const clansUrl = `${WEBSITE_CONFIGS.MEZON.baseURL.replace(/\/$/, '')}/clans`;

    await page.goto(clansUrl, { waitUntil: 'domcontentloaded' });
    await expect
      .poll(async () => (await page.locator('body').innerText()).trim().length, { timeout: 10000 })
      .toBeGreaterThan(20);

    await AllureReporter.step(
      'Type search keyword into Discover search input if present',
      async () => {
        const searchInput = page
          .locator('input[type="text"], input[type="search"], input[placeholder]')
          .first();
        if (await searchInput.isVisible({ timeout: 5000 }).catch(() => false)) {
          await searchInput.fill('mezon');
          await page.waitForTimeout(500);
          expect(await searchInput.inputValue()).toBe('mezon');
          await searchInput.fill('');
        }
      }
    );

    await AllureReporter.step('Toggle Verified filter checkbox if present', async () => {
      const verifiedCheckbox = page
        .locator('label')
        .filter({ hasText: /Verified/i })
        .locator('input[type="checkbox"]:visible')
        .first()
        .or(page.locator('input[type="checkbox"]:visible').first());
      if (await verifiedCheckbox.isVisible({ timeout: 3000 }).catch(() => false)) {
        const initial = await verifiedCheckbox.isChecked();
        await verifiedCheckbox.click();
        await expect(verifiedCheckbox).toBeChecked({ checked: !initial, timeout: 5000 });
        await verifiedCheckbox.click();
        await expect(verifiedCheckbox).toBeChecked({ checked: initial, timeout: 5000 });
      }
    });
  });
});
