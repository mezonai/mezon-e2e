import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Profile - Idle & Invisible Presence Statuses', () => {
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

  async function selectPresenceStatus(
    page: any,
    profilePage: ProfilePage,
    targetLabel: 'Idle' | 'Invisible' | 'Online'
  ) {
    const existingModal = page.locator('.bg-outside-footer').first();
    if (await existingModal.isVisible({ timeout: 500 }).catch(() => false)) {
      await page.keyboard.press('Escape');
      await existingModal.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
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

    const option = page
      .locator('div, button, li')
      .filter({ hasText: new RegExp(`^${targetLabel}$`, 'i') })
      .last();
    await expect(option).toBeVisible({ timeout: 5000 });
    await option.hover();
    await option.click().catch(() => {});

    const foreverOption = page
      .locator('div, button, li')
      .filter({ hasText: /^Forever$/i })
      .last();
    if (await foreverOption.isVisible({ timeout: 1500 }).catch(() => false)) {
      await foreverOption.click();
    }
    if (await existingModal.isVisible({ timeout: 500 }).catch(() => false)) {
      await page.keyboard.press('Escape');
      await existingModal.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
    }
  }

  test('TC01: User can switch presence status to Idle, Invisible, and restore Online', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'status-presence'] });
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Switch status to Idle and verify Idle label in footer', async () => {
      await selectPresenceStatus(page, profilePage, 'Idle');
      await expect(page.getByText('Idle', { exact: true }).last()).toBeVisible({
        timeout: 5000,
      });
    });

    await AllureReporter.step(
      'Switch status to Invisible and verify Invisible label in footer',
      async () => {
        await selectPresenceStatus(page, profilePage, 'Invisible');
        await expect(page.getByText('Invisible', { exact: true }).last()).toBeVisible({
          timeout: 5000,
        });
      }
    );

    await AllureReporter.step(
      'Restore status back to Online and verify Online label in footer',
      async () => {
        await selectPresenceStatus(page, profilePage, 'Online');
        await expect(page.locator('.bg-green-500').first()).toBeVisible({
          timeout: 5000,
        });
      }
    );
  });
});
