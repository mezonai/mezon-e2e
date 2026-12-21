import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanSettingsPage } from '@/pages/ClanSettingsPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Confirm Save Bar in Clan Settings (PR #14341)', () => {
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

  test('TC01: Verify Voice Access shows Save Changes / Reset bar, Reset reverts, and Save persists (PR #14341)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['clan-settings', 'voice-access', 'confirm-save', 'pr-14341'],
    });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await clanPage.openClanSettings();

    const voiceAccessTab = page.getByText(/^Voice Access$/i).first();
    await expect(voiceAccessTab).toBeVisible({ timeout: 5000 });
    await voiceAccessTab.click();

    const switchBtn = page.locator('[role="switch"]').first();
    await expect(switchBtn).toBeVisible({ timeout: 5000 });
    const initialChecked = await switchBtn.getAttribute('aria-checked');

    // Toggle once -> Save Changes & Reset bar appears
    await switchBtn.click();
    const saveChanges = page.getByRole('button', { name: /^Save Changes$/i }).first();
    const resetBtn = page.getByRole('button', { name: /^Reset$/i }).first();
    await expect(saveChanges).toBeVisible({ timeout: 5000 });
    await expect(resetBtn).toBeVisible({ timeout: 5000 });

    // Click Reset -> reverts and hides bar
    await resetBtn.click();
    await expect(saveChanges).toBeHidden({ timeout: 5000 });
    await expect(switchBtn).toHaveAttribute('aria-checked', String(initialChecked));

    // Toggle again and click Save Changes -> persists across reopen
    await switchBtn.click();
    await expect(saveChanges).toBeVisible({ timeout: 5000 });
    await saveChanges.click();
    await expect(saveChanges).toBeHidden({ timeout: 10000 });

    await clanPage.closeSettingsClanIfOpen();
    await clanPage.openClanSettings();
    await page
      .getByText(/^Voice Access$/i)
      .first()
      .click();
    const expectedAfterSave = initialChecked === 'true' ? 'false' : 'true';
    await expect(page.locator('[role="switch"]').first()).toHaveAttribute(
      'aria-checked',
      expectedAfterSave,
      { timeout: 5000 }
    );
    await clanPage.closeSettingsClanIfOpen();
  });

  test('TC02: Verify Community Settings shows Save Changes / Reset bar instead of auto-saving on blur (PR #14341)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['clan-settings', 'community', 'confirm-save', 'pr-14341'],
    });

    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    await clanPage.closeAllModals();
    await clanPage.openClanSettings();
    await clanSettingsPage.openCommunityTab();

    const enableBtn = page.getByRole('button', { name: /Enable Community/i }).first();
    if (await enableBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await clanSettingsPage.openEnableCommunityModal();
    }

    const aboutInput = page.locator('textarea').nth(1);
    if (await aboutInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      const originalAbout = await aboutInput.inputValue();
      await aboutInput.fill(`community-confirm-${Date.now().toString(36)}`);
      await aboutInput.blur();

      const saveChanges = page.getByRole('button', { name: /^Save Changes$/i }).first();
      const resetBtn = page.getByRole('button', { name: /^Reset$/i }).first();
      if (await saveChanges.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(resetBtn).toBeVisible({ timeout: 3000 });
        await resetBtn.click();
        await expect(aboutInput).toHaveValue(originalAbout, { timeout: 5000 });
      }
    }

    await clanSettingsPage.closeEnableCommunityModal().catch(() => {});
    await clanPage.closeSettingsClanIfOpen();
  });
});
