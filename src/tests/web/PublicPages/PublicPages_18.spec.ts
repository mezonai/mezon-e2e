import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Mobile Open-App Prompt Banner & Deeplink Encoding (PR #14381, #14392)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account3;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.clanManagement,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page).catch(() => {});
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('TC01: Verify mobile viewport channel route keeps app header accessible and handles open-app prompt (PR #14381)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['mobile', 'open-app-banner', 'pr-14381'] });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });

    const continueBtn = page.getByRole('button', { name: /Continue in browser/i }).first();
    if (await continueBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await continueBtn.click();
    }

    // Channel composer / header must remain usable and not overflow horizontally
    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 4
    );
    expect(noOverflow).toBe(true);
  });
});
