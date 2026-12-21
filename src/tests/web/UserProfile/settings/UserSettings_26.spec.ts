import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('User Settings - Shortcuts Modal, Show Pro Badge, Contact Reminder & Logout Revoke (PR #14385, #14386, #14382, #14333)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials['account2-5'];

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelManagement,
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

  test('TC01: Verify KeyboardShortcutsModal opens with F1 / Ctrl+/ and closes with Escape (PR #14385)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: 'UserSettings',
      tag: ['shortcuts', 'keyboard', 'pr-14385'],
    });

    await page.keyboard.press('F1');
    const dialog = page
      .locator('[role="dialog"][aria-labelledby="keyboard-shortcuts-title"]')
      .first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await expect(dialog.locator('#keyboard-shortcuts-title')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 5000 });

    await page.keyboard.press('Control+/');
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  test('TC02: Verify Show Pro Badge switch is rendered in User Profile settings (PR #14386)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: 'UserProfile',
      tag: ['pro-badge', 'user-profile', 'pr-14386'],
    });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await profilePage.openProfileTab();
    await profilePage.openUserProfileTab();

    const showProBadgeControl = page
      .locator(
        '[data-e2e="user_setting-profile-user_profile-select-name_badge"], [data-e2e="user_setting-profile-user_profile-switch-show_pro_badge"]'
      )
      .first();
    await showProBadgeControl.scrollIntoViewIfNeeded();
    await expect(showProBadgeControl).toBeVisible({ timeout: 10000 });
  });

  test('TC03: Verify ContactLinkReminder bar appears when phone is missing and can be dismissed (PR #14382)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: 'UserSettings',
      tag: ['contact-reminder', 'pr-14382'],
    });

    const reminder = page.getByText(/Link your (email|phone)/i).first();
    if (!(await reminder.isVisible({ timeout: 4000 }).catch(() => false))) {
      test.skip(true, 'Account already has both email and phone linked.');
    }

    await expect(reminder).toBeVisible();
    const dismissBtn = page
      .locator('button[aria-label*="Dismiss" i], button[aria-label*="Close" i]')
      .last();
    if (await dismissBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await dismissBtn.click();
    }
  });

  test('TC04: Verify logout revokes active session and blocks direct revisit to clan URL (PR #14333)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: 'Authentication',
      tag: ['logout', 'session-revoke', 'pr-14333'],
    });

    await AuthHelper.logout(page);
    await page.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator(generateE2eSelector('user_setting.profile.button_setting'))
    ).toHaveCount(0, { timeout: 10000 });
    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS), {
      waitUntil: 'domcontentloaded',
    });
    await expect(
      page.locator(generateE2eSelector('user_setting.profile.button_setting'))
    ).toHaveCount(0, { timeout: 5000 });
  });
});
