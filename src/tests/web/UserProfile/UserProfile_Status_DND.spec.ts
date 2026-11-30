import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Profile - Do Not Disturb (DND) Presence Status', () => {
  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: AllureConfig.Stories.PROFILE_SETUP,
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
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: User can switch presence status to Do Not Disturb and restore Online', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'status-dnd'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Open Footer Profile and switch status to Do Not Disturb',
      async () => {
        await profilePage.openFooterProfileModal();
        const footerModal = page.locator('.bg-outside-footer').first();
        await expect(footerModal).toBeVisible({ timeout: 5000 });
        const statusTrigger = footerModal
          .locator('div, button, span')
          .filter({ hasText: /^(Online|Idle|Do Not Disturb|Invisible)$/i })
          .first();
        await expect(statusTrigger).toBeVisible({ timeout: 5000 });
        await statusTrigger.hover();
        await statusTrigger.click().catch(() => {});

        const dndOption = page
          .locator('div, button, li')
          .filter({ hasText: /^Do Not Disturb$/i })
          .last();
        await expect(dndOption).toBeVisible({ timeout: 5000 });
        await dndOption.hover();
        await dndOption.click().catch(() => {});

        const foreverOption = page
          .locator('div, button, li')
          .filter({ hasText: /^Forever$/i })
          .last();
        if (await foreverOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await foreverOption.click();
        }
      }
    );

    await AllureReporter.step(
      'Verify DND indicator (red dot / label) in footer profile',
      async () => {
        const footerDndIndicator = page
          .locator('.status-user-background .bg-red-500, .bg-red-500')
          .first();
        await expect(footerDndIndicator).toBeVisible({ timeout: 5000 });
      }
    );

    await AllureReporter.step('Restore status back to Online', async () => {
      const existingFooterModal = page.locator('.bg-outside-footer').first();
      if (await existingFooterModal.isVisible({ timeout: 500 }).catch(() => false)) {
        await page.keyboard.press('Escape');
        await existingFooterModal.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
      }
      await profilePage.openFooterProfileModal();
      const footerModal = page.locator('.bg-outside-footer').first();
      await expect(footerModal).toBeVisible({ timeout: 5000 });
      const statusTrigger = footerModal
        .locator('div, button, span')
        .filter({ hasText: /^(Online|Idle|Do Not Disturb|Invisible)$/i })
        .first();
      await expect(statusTrigger).toBeVisible({ timeout: 5000 });
      await statusTrigger.hover();
      await statusTrigger.click().catch(() => {});

      const onlineOption = page
        .locator('div, button, li')
        .filter({ hasText: /^Online$/i })
        .last();
      await expect(onlineOption).toBeVisible({ timeout: 5000 });
      await onlineOption.click();
    });
  });
});
