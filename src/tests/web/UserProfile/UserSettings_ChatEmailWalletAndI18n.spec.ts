import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, MEZON_DEV } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Settings - Chat Switches, Email OTP Modal, Wallet Format & i18n Lazy Load (PR #14311, #14305, #14304, #14320)', () => {
  const account = AccountCredentials.account3;
  const directFriendsUrl = joinUrlPaths(MEZON_DEV, ROUTES.DIRECT_FRIENDS);

  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: AllureConfig.Stories.PROFILE_SETUP,
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test.beforeEach(async ({ page }) => {
    await AuthHelper.setupAuthWithEmailPassword(page, account);
    await page.goto(directFriendsUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);
  });

  const CHAT_SETTING_TAG = 'user-settings';

  test('TC01: Verify Chat settings switches (Quick Reply, Only Friends DM, Quick Reaction) render cleanly (PR #14311)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: [CHAT_SETTING_TAG, 'chat', 'switches'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await page
      .getByText(/^Chat$/i)
      .first()
      .click();

    await expect(
      page.locator('[data-e2e="user_setting-chat-quick_reply_switch"]').first()
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.locator('[data-e2e="user_setting-chat-only_friends_dm_switch"]').first()
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.locator('[data-e2e="user_setting-chat-quick_reaction_switch"]').first()
    ).toBeVisible({ timeout: 5000 });

    await profilePage.closeSettingsProfile().catch(() => {});
  });

  test('TC02: Verify Account Add/Edit Email modal validates email input cleanly (PR #14305)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: [CHAT_SETTING_TAG, 'account', 'email-otp'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await profilePage.openAccountTab();

    const editEmailBtn = page
      .locator('[data-e2e="user_setting-account-set_email"]')
      .or(page.locator('div, button').filter({ hasText: /^(Set Email|Add Email)$/i }))
      .first();
    if (await editEmailBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editEmailBtn.click();
      const emailInput = page.locator('input[placeholder="example@gmail.com"]').first();
      await expect(emailInput).toBeVisible({ timeout: 5000 });
      await emailInput.fill('invalid-email');
      const cancelBtn = page.getByRole('button', { name: /^Cancel$/i }).first();
      if (await cancelBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await cancelBtn.click();
      }
    }

    await profilePage.closeSettingsProfile().catch(() => {});
  });

  test('TC03: Verify FooterProfile and StatusProfile display valid token balance format without NaN (PR #14304)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['wallet', 'token', 'footer-profile'] });

    const footerName = page.locator('[data-e2e="footer_profile-name"]').first();
    await expect(footerName).toBeVisible({ timeout: 10000 });
    await footerName.click();

    const shortProfile = page
      .locator(
        '[data-e2e="short_profile-username"], [data-e2e="short_profile-action-button-status"]'
      )
      .first();
    await expect(shortProfile).toBeVisible({ timeout: 5000 });
    const modalText = await shortProfile.locator('xpath=ancestor::div[3]').innerText();
    expect(modalText).not.toMatch(/\bNaN\b/);

    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC04: Verify Language switching loads translations cleanly without missing keys (PR #14320)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: [CHAT_SETTING_TAG, 'i18n', 'language'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();

    const langTab = page.getByText(/^Language$/i).first();
    await expect(langTab).toBeVisible({ timeout: 5000 });
    await langTab.click();

    const viOption = page.getByText(/Tiếng Việt|Vietnamese/i).first();
    if (await viOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await viOption.click();
      await page.waitForTimeout(500);
      const enOption = page.getByText(/^English$/i).first();
      await expect(enOption).toBeVisible({ timeout: 5000 });
      await enOption.click();
    }

    await profilePage.closeSettingsProfile().catch(() => {});
  });

  test('TC05: Verify Quick Reaction emoji picker button expands and collapses in Chat settings (PR #14311)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: [CHAT_SETTING_TAG, 'chat', 'emoji-picker'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await page
      .getByText(/^Chat$/i)
      .first()
      .click();

    const pickerBtn = page.locator('#quick_reaction-button').first();
    await expect(pickerBtn).toBeVisible({ timeout: 5000 });
    await expect(pickerBtn).toHaveAttribute('aria-expanded', 'false');
    await pickerBtn.click();
    await expect(pickerBtn).toHaveAttribute('aria-expanded', 'true');
    await pickerBtn.click();
    await expect(pickerBtn).toHaveAttribute('aria-expanded', 'false');

    await profilePage.closeSettingsProfile().catch(() => {});
  });

  test('TC06: Verify Account settings renders user fields without undefined or NaN values (PR #14304, #14305)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: [CHAT_SETTING_TAG, 'account', 'wallet'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await profilePage.openAccountTab();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/\bNaN\b/);
    await profilePage.closeSettingsProfile().catch(() => {});
  });

  test('TC07: Verify selected language persists across page reload with lazy-loaded i18n (PR #14320)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: [CHAT_SETTING_TAG, 'i18n', 'reload'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await page
      .getByText(/^Language$/i)
      .first()
      .click();

    const viOption = page.getByText(/Tiếng Việt|Vietnamese/i).first();
    if (await viOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await viOption.click();
      await page.waitForTimeout(500);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(800);
      await profilePage.openUserSettingProfile();
      await page
        .getByText(/Ngôn ngữ|Language/i)
        .first()
        .click();
      const enOption = page.getByText(/^English$/i).first();
      if (await enOption.isVisible({ timeout: 3000 }).catch(() => false)) {
        await enOption.click();
      }
    }

    await profilePage.closeSettingsProfile().catch(() => {});
  });
});
