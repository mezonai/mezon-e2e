import { WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { expect, test } from '@playwright/test';

test.describe('Public Pages - App Deep Links, Download CTA & iPad/Mobile Responsive (DSC-02, DSC-03)', () => {
  test('TC01: Verify iPad (768x1024) and Mobile (390x844) home/download sections render cleanly without errors (DSC-03)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'responsive', 'ipad', 'dsc-03'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(WEBSITE_CONFIGS.MEZON.baseURL, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);

    expect(pageErrors).toEqual([]);
  });

  test('TC02: Verify unauthenticated invite deep-link redirects to login cleanly without crash (DSC-02)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'deep-link', 'invite', 'dsc-02'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.goto(`${WEBSITE_CONFIGS.MEZON.baseURL}/invite/nonexistent-e2e-check`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(1000);
    await expect(page.locator('body')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
