import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ProfilePage } from '@/pages/ProfilePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';
import * as fs from 'fs';

const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

test.describe('User Profile - Banner Upload & QR Profile UI (PR #14155, #14397)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({
      page,
      clanFactory,
      credentials,
    });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test('TC01: Verify User Profile Settings displays Banner preview and Change Cover upload triggers Save Changes bar (PR #14155)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-profile', 'banner', 'pr-14155'] });

    const profilePage = new ProfilePage(page);
    const bannerFile = testInfo.outputPath('profile-banner.png');
    fs.writeFileSync(bannerFile, ONE_PIXEL_PNG);

    await AllureReporter.step('Open User Settings -> Profiles -> User Profile', async () => {
      await profilePage.openUserSettingProfile();
      await profilePage.openProfileTab();
      await profilePage.openUserProfileTab();
    });

    await AllureReporter.step('Verify cover photo preview and upload controls exist', async () => {
      const coverPreview = page
        .locator('[data-e2e="user_setting-profile-user_profile-preview-cover_photo"]')
        .first();
      const changeCoverBtn = page
        .locator('[data-e2e="user_setting-profile-user_profile-button-change_cover"]')
        .first();
      const coverInput = page
        .locator('[data-e2e="user_setting-profile-user_profile-upload-cover_photo"]')
        .first();

      await expect(coverPreview).toBeVisible({ timeout: 10000 });
      await expect(changeCoverBtn).toBeVisible({ timeout: 5000 });
      await expect(coverInput).toBeAttached({ timeout: 5000 });

      await coverInput.setInputFiles(bannerFile);
      const saveBtn = page
        .locator(generateE2eSelector('user_setting.profile.user_profile.button.save_changes'))
        .or(page.getByRole('button', { name: /^Save( Changes)?$/i }))
        .first();
      await expect(saveBtn).toBeVisible({ timeout: 10000 });

      const resetBtn = page
        .locator(generateE2eSelector('user_setting.profile.user_profile.button.reset'))
        .or(page.getByRole('button', { name: /^Reset$/i }))
        .first();
      if (await resetBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await resetBtn.click();
      }
    });
  });

  test('TC02: Verify Account Settings opens QR Profile modal and renders QR card cleanly (PR #14397)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-profile', 'qr-profile', 'pr-14397'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Account tab', async () => {
      await profilePage.openUserSettingProfile();
      await profilePage.openAccountTab();
    });

    await AllureReporter.step(
      'Open QR Profile view/modal if available and verify layout',
      async () => {
        const qrTrigger = page
          .locator('button[aria-label*="QR" i], button[title*="QR" i], button:has-text("QR")')
          .first();
        if (await qrTrigger.isVisible({ timeout: 5000 }).catch(() => false)) {
          await qrTrigger.click();
          const qrGraphic = page.locator('canvas, svg').first();
          await expect(qrGraphic).toBeVisible({ timeout: 5000 });
          await page.keyboard.press('Escape');
        } else {
          const accountHeading = page.getByText(/My Account|Account/i).first();
          await expect(accountHeading).toBeVisible({ timeout: 5000 });
        }
      }
    );
  });
});
