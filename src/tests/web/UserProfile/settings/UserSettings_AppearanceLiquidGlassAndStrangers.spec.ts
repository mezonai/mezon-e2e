import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ProfilePage } from '@/pages/ProfilePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, type Page, test } from '@playwright/test';

async function openAppearanceTab(page: Page, profilePage: ProfilePage): Promise<void> {
  await profilePage.openUserSettingProfile();
  const appearanceBtn = page.getByRole('button', { name: /^Appearance$/i }).first();
  await expect(appearanceBtn).toBeVisible({ timeout: 10000 });
  await appearanceBtn.click();
}

test.describe('User Settings - Icon Animations, Liquid Glass & Strangers DM Filter', () => {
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

  test('TC01: Toggle Icon animations switch in Appearance settings and persist across reload', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-settings', 'appearance', 'icon-animations'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Appearance', async () => {
      await openAppearanceTab(page, profilePage);
    });

    const switchLabel = page
      .locator('[data-e2e="user_setting-appearance-icon_motion-switch"]')
      .first();
    const switchInput = switchLabel.locator('input[type="checkbox"]').first();
    await switchLabel.scrollIntoViewIfNeeded();
    await expect(switchLabel).toBeVisible({ timeout: 10000 });

    const initialState = await switchInput.isChecked();

    await AllureReporter.step(
      'Toggle Icon animations and verify persistence after reload',
      async () => {
        await switchLabel.click();
        await expect(switchInput).toBeChecked({ checked: !initialState, timeout: 5000 });

        await page.reload({ waitUntil: 'domcontentloaded' });
        await openAppearanceTab(page, profilePage);
        await switchLabel.scrollIntoViewIfNeeded();
        await expect(switchInput).toBeChecked({ checked: !initialState, timeout: 5000 });
      }
    );

    await AllureReporter.step('Restore original Icon animations state', async () => {
      await switchLabel.click();
      await expect(switchInput).toBeChecked({ checked: initialState, timeout: 5000 });
    });
  });

  test("TC02: Toggle Don't receive messages from strangers switch in Chat settings", async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-settings', 'chat', 'strangers-dm'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Chat', async () => {
      await profilePage.openUserSettingProfile();
      await profilePage.openChatTab();
    });

    const switchLabel = page
      .locator('[data-e2e="user_setting-chat-only_friends_dm_switch"]')
      .first();
    const switchInput = switchLabel.locator('input[type="checkbox"]').first();
    await switchLabel.scrollIntoViewIfNeeded();
    await expect(switchLabel).toBeVisible({ timeout: 10000 });

    const initialState = await switchInput.isChecked();

    await AllureReporter.step(
      "Toggle Don't receive messages from strangers and verify persistence",
      async () => {
        await switchLabel.click();
        await expect(switchInput).toBeChecked({ checked: !initialState, timeout: 5000 });

        await page.waitForTimeout(1000);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await profilePage.openUserSettingProfile();
        await profilePage.openChatTab();
        await switchLabel.scrollIntoViewIfNeeded();
        await expect(switchInput).toBeChecked({ checked: !initialState, timeout: 5000 });
      }
    );

    await AllureReporter.step('Restore original strangers DM filter state', async () => {
      await switchLabel.click();
      await expect(switchInput).toBeChecked({ checked: initialState, timeout: 5000 });
    });
  });

  test('TC03: Toggle Liquid Glass and test intensity presets, transparency slider/reset & refraction (PR #14401)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-settings', 'appearance', 'liquid-glass'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Appearance', async () => {
      await openAppearanceTab(page, profilePage);
    });

    const glassInput = page.getByTestId('mz-surface-material-toggle').first();
    const glassVisible = await glassInput
      .locator('xpath=ancestor::label[1]')
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    test.skip(!glassVisible, 'Liquid Glass (PR #14401) is not deployed on this environment yet');

    const glassLabel = glassInput.locator('xpath=ancestor::label[1]');
    const wasEnabled = await glassInput.isChecked();

    await AllureReporter.step(
      'Enable Liquid Glass and exercise presets, slider, and refraction',
      async () => {
        if (!wasEnabled) {
          await glassLabel.click();
          await expect(glassInput).toBeChecked({ timeout: 5000 });
        }

        for (const preset of ['subtle', 'balanced', 'vivid'] as const) {
          const presetBtn = page.getByTestId(`mz-glass-intensity-${preset}`).first();
          await expect(presetBtn).toBeVisible({ timeout: 5000 });
          await presetBtn.click();
          await expect(presetBtn).toHaveAttribute('aria-pressed', 'true');
        }

        const slider = page.getByTestId('mz-glass-transparency-slider').first();
        const valuePill = page.getByTestId('mz-glass-transparency-value').first();
        const resetBtn = page.getByTestId('mz-glass-transparency-reset').first();
        await expect(slider).toBeVisible({ timeout: 5000 });
        await slider.fill('80');
        await expect(valuePill).toContainText('%');
        if (await resetBtn.isEnabled().catch(() => false)) {
          await resetBtn.click();
        }

        const refractionInput = page.getByTestId('mz-glass-refraction-toggle').first();
        if (await refractionInput.isEnabled().catch(() => false)) {
          const refractionLabel = refractionInput.locator('xpath=ancestor::label[1]');
          const refractionBefore = await refractionInput.isChecked();
          await refractionLabel.click();
          await expect(refractionInput).toBeChecked({ checked: !refractionBefore, timeout: 5000 });
          await refractionLabel.click();
        }
      }
    );

    await AllureReporter.step('Restore original Liquid Glass state', async () => {
      if (!wasEnabled) {
        await glassLabel.click();
        await expect(glassInput).not.toBeChecked({ timeout: 5000 });
      }
    });
  });
});
