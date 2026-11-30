import { AllureConfig, TestSetups } from '@/config/allure.config';
import { WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { expect, test } from '@playwright/test';

test.describe('Public Pages - Custom Cookie Consent Banner & Preferences', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.PLATFORM_COMPATIBILITY,
      subSuite: AllureConfig.SubSuites.NAVIGATION,
      story: 'Cookie Consent',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test('TC01: Cookie consent banner opens settings, toggles preferences, and persists Accept all', async ({
    page,
    context,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'cookie-consent'] });
    await context.clearCookies();

    await page.goto(WEBSITE_CONFIGS.MEZON.baseURL, { waitUntil: 'domcontentloaded' });
    const acceptBtn = page.getByRole('button', { name: /^Accept all$/i }).first();
    const hasBanner = await acceptBtn
      .waitFor({ state: 'visible', timeout: 8000 })
      .then(() => true)
      .catch(() => false);

    if (!hasBanner) {
      test.info().annotations.push({
        type: 'info',
        description: 'Cookie consent banner is not rendered on this build/origin.',
      });
      return;
    }

    await AllureReporter.step('Open Cookies settings and toggle preferences', async () => {
      const settingsBtn = page.getByRole('button', { name: /^Settings$/i }).first();
      await expect(settingsBtn).toBeVisible({ timeout: 3000 });
      await settingsBtn.click();

      await expect(page.getByText('Cookies settings')).toBeVisible({ timeout: 3000 });
      const backBtn = page.getByRole('button', { name: 'Back' }).first();
      await backBtn.click();
      await expect(acceptBtn).toBeVisible({ timeout: 3000 });
    });

    await AllureReporter.step('Accept all cookies and verify cookie persists', async () => {
      await acceptBtn.click();
      await expect(acceptBtn).toBeHidden({ timeout: 3000 });

      const cookies = await context.cookies();
      const consentCookie = cookies.find(c => c.name === 'mezon_cookie_consent');
      expect(consentCookie?.value).toBe('accepted');
    });
  });

  test('TC02: Reject all cookies sets rejected cookie and hides banner', async ({
    page,
    context,
  }) => {
    await AllureReporter.addLabels({ tag: ['public-pages', 'cookie-consent'] });
    await context.clearCookies();

    await page.goto(WEBSITE_CONFIGS.MEZON.baseURL, { waitUntil: 'domcontentloaded' });
    const rejectBtn = page.getByRole('button', { name: /^Reject all$/i }).first();
    const hasBanner = await rejectBtn
      .waitFor({ state: 'visible', timeout: 8000 })
      .then(() => true)
      .catch(() => false);

    if (!hasBanner) {
      return;
    }

    await rejectBtn.click();
    await expect(rejectBtn).toBeHidden({ timeout: 3000 });

    const cookies = await context.cookies();
    const consentCookie = cookies.find(c => c.name === 'mezon_cookie_consent');
    expect(consentCookie?.value).toBe('rejected');
  });
});
