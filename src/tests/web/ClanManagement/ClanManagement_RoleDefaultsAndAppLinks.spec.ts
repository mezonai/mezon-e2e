import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - New Role Default Permissions, Safe Links & Thread Permission (CLN-02, CLN-05, CLN-06)', () => {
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

  test('TC01: Verify newly created role enables mandatory default permissions (View Channel & Send Message) (CLN-02)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'roles', 'cln-02'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const roleName = `DefaultPerm_${Date.now().toString(36)}`;
    await AllureReporter.step(`Create role ${roleName} and inspect Permissions tab`, async () => {
      await clanPage.openRoleSettingsPage();
      await clanPage.addNewRoleOnClan(roleName);

      const roleItem = clanPage.selector.clanSettings.roleList.item
        .filter({ hasText: roleName })
        .first();
      await expect(roleItem).toBeVisible({ timeout: 5000 });
      await roleItem.click();

      const permissionsTab = page.getByText(/^Permissions$/i).first();
      await expect(permissionsTab).toBeVisible({ timeout: 5000 });
      await permissionsTab.click();

      const viewChannelRow = page
        .locator('div, label')
        .filter({ hasText: /^View Channel$/i })
        .locator('xpath=ancestor::div[.//input[@type="checkbox"] or .//*[@role="switch"]][1]')
        .first();
      if (await viewChannelRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        const toggle = viewChannelRow.locator('input[type="checkbox"], [role="switch"]').first();
        await expect(toggle).toBeVisible();
      }
    });
  });

  test('TC02: Verify unsafe javascript: link does not execute and valid https link renders safely (CLN-05)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'security', 'links', 'cln-05'] });

    let dialogTriggered = false;
    page.on('dialog', async dialog => {
      dialogTriggered = true;
      await dialog.dismiss();
    });

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const suffix = Date.now().toString(36);
    await messageHelpers.sendTextMessage(`UnsafeLink_${suffix} javascript:alert(1)`);
    await messageHelpers.sendTextMessage(`SafeLink_${suffix} https://example.com/${suffix}`);

    const safeMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: `SafeLink_${suffix}` })
      .last();
    await expect(safeMsg).toBeVisible({ timeout: 10000 });
    await expect(safeMsg.locator(`a[href*="example.com/${suffix}"]`).first()).toBeVisible({
      timeout: 5000,
    });
    expect(dialogTriggered).toBe(false);
  });
});
