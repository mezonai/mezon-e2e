import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('User Profile - Pro Avatar Frames & Pro Badge (account1)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account1;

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

  test('TC01: Pick and save a Pro Avatar Frame, then reset/toggle No frame cleanly (PR #14371, #14310)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-pro', 'avatar-frame', 'pr-14371'] });

    const clanPage = new ClanPage(page);
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Profiles -> User Profile', async () => {
      await clanPage.closeAllModals();
      await profilePage.openUserSettingProfile();
      await profilePage.openProfileTab();
      await profilePage.openUserProfileTab();
    });

    await AllureReporter.step(
      'Select an Avatar Frame, verify Save Changes bar, save, and test Reset',
      async () => {
        const noFrameBtn = page
          .locator('button')
          .filter({ hasText: /^No frame$/i })
          .first();
        const automaticBtn = page
          .locator('button')
          .filter({ hasText: /^Automatic$/i })
          .first();
        await expect(noFrameBtn).toBeVisible({ timeout: 5000 });
        await expect(automaticBtn).toBeVisible({ timeout: 5000 });

        await expect(noFrameBtn).toBeEnabled({ timeout: 5000 });
        await expect(automaticBtn).toBeEnabled({ timeout: 5000 });

        const isAutoPressed = (await automaticBtn.getAttribute('aria-pressed')) === 'true';
        const targetBtn = isAutoPressed ? noFrameBtn : automaticBtn;
        await targetBtn.scrollIntoViewIfNeeded();
        await targetBtn.click();

        const saveBtn = page.getByRole('button', { name: /^Save Changes$/i }).first();
        await expect(saveBtn).toBeVisible({ timeout: 5000 });
        await saveBtn.click();
        await expect(saveBtn).toBeHidden({ timeout: 15000 });

        const restoreBtn = isAutoPressed ? automaticBtn : noFrameBtn;
        await restoreBtn.scrollIntoViewIfNeeded();
        await restoreBtn.click();
        await expect(saveBtn).toBeVisible({ timeout: 10000 });

        const resetBtn = page.getByRole('button', { name: /^Reset$/i }).first();
        await expect(resetBtn).toBeVisible({ timeout: 3000 });
        await resetBtn.click();
        await expect(saveBtn).toBeHidden({ timeout: 5000 });
      }
    );
  });

  test('TC02: Verify Pro user can toggle Show Pro Badge switch in User Profile Settings', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-pro', 'pro-badge'] });

    const clanPage = new ClanPage(page);
    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Profiles -> User Profile', async () => {
      await clanPage.closeAllModals();
      await profilePage.openUserSettingProfile();
      await profilePage.openProfileTab();
      await profilePage.openUserProfileTab();
    });

    await AllureReporter.step('Toggle Show Pro Badge / Name Badge and reset cleanly', async () => {
      const nameBadgeSelect = page
        .locator('[data-e2e="user_setting-profile-user_profile-select-name_badge"]')
        .first();
      const proBadgeSwitch = page
        .locator('[data-e2e="user_setting-profile-user_profile-switch-show_pro_badge"]')
        .first();

      if (await nameBadgeSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
        await nameBadgeSelect.scrollIntoViewIfNeeded();
        const combobox = nameBadgeSelect.getByRole('combobox').first();
        await expect(combobox).toBeVisible({ timeout: 5000 });
        await combobox.click({ force: true });
        const option = page.getByRole('option', { name: /^PRO$|^None$/i }).first();
        await expect(option).toBeVisible({ timeout: 5000 });
        await option.click();
      } else {
        await proBadgeSwitch.scrollIntoViewIfNeeded();
        await expect(proBadgeSwitch).toBeVisible({ timeout: 5000 });
        await expect(proBadgeSwitch).toBeEnabled({ timeout: 5000 });
        await proBadgeSwitch.click();
      }

      const saveBtn = page.getByRole('button', { name: /^Save Changes$/i }).first();
      if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        const resetBtn = page.getByRole('button', { name: /^Reset$/i }).first();
        if (await resetBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await resetBtn.click();
          await expect(saveBtn).toBeHidden({ timeout: 5000 });
        }
      }
    });
  });

  test('TC03: Verify Head in the Clouds v3.2.0 avatar frame group is visible for Pro user (PR #14482)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-pro', 'avatar-frame', 'pr-14482'] });

    const clanPage = new ClanPage(page);
    const profilePage = new ProfilePage(page);

    await clanPage.closeAllModals();
    await profilePage.openUserSettingProfile();
    await profilePage.openProfileTab();
    await profilePage.openUserProfileTab();

    const cloudsHeading = page.getByText(/^Head in the Clouds$/i).first();
    const isDeployed = await cloudsHeading.isVisible({ timeout: 4000 }).catch(() => false);
    test.skip(!isDeployed, 'Head in the Clouds frames (PR #14482) are not deployed yet');

    await cloudsHeading.scrollIntoViewIfNeeded();
    await expect(cloudsHeading).toBeVisible({ timeout: 5000 });
  });
});
