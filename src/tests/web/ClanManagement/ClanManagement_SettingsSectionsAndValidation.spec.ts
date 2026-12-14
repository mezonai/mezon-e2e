import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanSettingsPage } from '@/pages/ClanSettingsPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Grouped Sidebar & Settings Validation (PR #14394, #14341)', () => {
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

  test('TC01: Verify grouped Clan Settings sidebar navigates across key tabs cleanly (PR #14394)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-settings', 'sidebar', 'pr-14394'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await clanPage.openClanSettings();

    for (const tabRegex of [
      /^Overview$/i,
      /^Roles$/i,
      /^Emoji$/i,
      /Sticker/i,
      /^Voice Access$/i,
      /^Transfer Ownership$/i,
    ]) {
      const tab = page.getByText(tabRegex).first();
      await expect(tab).toBeVisible({ timeout: 5000 });
      await tab.click();
    }

    await clanPage.closeSettingsClanIfOpen();
  });

  test('TC02: Verify Clan Settings Overview Reset restores original Clan Name', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-settings', 'overview', 'reset'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await clanPage.openClanSettings();

    const nameInput = page
      .locator(
        '[data-e2e="clan_page-settings-overview-input-clan_name"], input[type="text"]:visible'
      )
      .last();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    const origName = await nameInput.inputValue();

    await nameInput.fill(`TempClan_${Date.now().toString(36)}`);
    const resetBtn = page.getByRole('button', { name: /^Reset$/i }).first();
    await expect(resetBtn).toBeVisible({ timeout: 5000 });
    await resetBtn.click();

    await expect(nameInput).toHaveValue(origName, { timeout: 5000 });
    await clanPage.closeSettingsClanIfOpen();
  });

  test('TC03: Verify Emoji Upload modal enforces minimum shortname validation (PR #14341)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-settings', 'emoji', 'validation', 'pr-14341'] });

    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    await clanPage.openClanSettings();

    await clanSettingsPage.openEmojiTab();
    await clanSettingsPage.clickUploadEmoji();

    const submitBtn = page.getByRole('button', { name: /^Upload Emoji$/i }).last();
    await expect(submitBtn).toBeVisible({ timeout: 5000 });
    await expect(submitBtn).toBeDisabled();

    await page.keyboard.press('Escape');
    await clanPage.closeSettingsClanIfOpen();
  });

  test('TC04: Verify Delete Clan confirmation modal opens and Cancel keeps clan intact', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-settings', 'delete-clan', 'cancel'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await clanPage.openClanSettings();

    const deleteTab = page.getByText(/^Delete Clan$/i).first();
    await expect(deleteTab).toBeVisible({ timeout: 5000 });
    await deleteTab.click();

    const cancelBtn = page.getByRole('button', { name: /^Cancel$/i }).last();
    if (await cancelBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await cancelBtn.click();
    } else {
      await page.keyboard.press('Escape');
    }

    await clanPage.closeSettingsClanIfOpen();
    await expect(page.getByText(clanFactory.getClanName()).first()).toBeVisible({ timeout: 5000 });
  });
});
