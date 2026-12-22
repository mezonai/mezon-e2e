import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('External Meeting - /meet Creation, Copy Link & Invite Modal', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: AllureConfig.SubSuites.CHAT_INTERFACE,
      story: 'External Meeting',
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
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Authenticated user opens /meet, creates external meeting, copies link, and opens Invite modal', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['external-meet', 'meeting'] });

    await AllureReporter.step('Navigate to /meet and wait for meeting creation', async () => {
      await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, '/meet'), {
        waitUntil: 'domcontentloaded',
      });

      await expect(page.getByRole('heading', { name: /Mezon External Meeting/i })).toBeVisible({
        timeout: 20000,
      });
      await expect(page.getByText(/Meeting created successfully!/i)).toBeVisible({
        timeout: 10000,
      });
      await expect(page.getByRole('button', { name: /Join Meeting/i })).toBeVisible({
        timeout: 5000,
      });
    });

    await AllureReporter.step(
      'Click Copy Link and verify clipboard contains meeting URL',
      async () => {
        const copyBtn = page.getByRole('button', { name: /Copy Link/i });
        await expect(copyBtn).toBeVisible({ timeout: 5000 });
        await copyBtn.click();

        const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
        expect(clipboardText).toMatch(/https?:\/\/(?:.+\/meeting\/|shorten[^/]*\.[^/]+\/\S+)/i);
      }
    );

    await AllureReporter.step('Open Invite modal from /meet and close it', async () => {
      const inviteBtn = page.getByRole('button', { name: /^Invite$/i });
      await expect(inviteBtn).toBeVisible({ timeout: 5000 });
      await inviteBtn.click();

      const modalTitle = page.getByText(/Invite friends to External Event/i);
      await expect(modalTitle).toBeVisible({ timeout: 5000 });
      await expect(page.getByPlaceholder(/Search for friends/i)).toBeVisible({ timeout: 5000 });

      await page.getByRole('button', { name: '×' }).click();
      await expect(modalTitle).toBeHidden({ timeout: 5000 });
    });
  });
});
