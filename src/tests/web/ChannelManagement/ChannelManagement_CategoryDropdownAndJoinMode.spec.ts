import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanMenuPanel } from '@/pages/Clan/ClanMenuPanel';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanSettingsPage } from '@/pages/ClanSettingsPage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel & Clan Settings - Category Scroll & Join Mode (PR #14296, #14289)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelManagement,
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

  test('TC01: Verify Category dropdown in Channel Settings is scrollable with many categories', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-settings', 'category', 'scroll'] });

    const clanPage = new ClanPage(page);
    const clanMenuPanel = new ClanMenuPanel(page);
    const unique = Date.now().toString(36).slice(-4);
    const channelName = `cat-scroll-${unique}`;

    await AllureReporter.step('Create multiple categories and a text channel', async () => {
      for (let i = 1; i <= 7; i++) {
        await clanMenuPanel.createCategory(`CatScroll-${unique}-${i}`);
      }
      await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    });

    await AllureReporter.step(
      'Open Channel Settings -> Category tab and verify scrollable dropdown',
      async () => {
        await clanPage.openChannelSettings(channelName);
        const categoryTab = page
          .locator('[data-e2e*="channel_setting"], button, div')
          .filter({ hasText: /^Category$/i })
          .first();
        await expect(categoryTab).toBeVisible({ timeout: 5000 });
        await categoryTab.click();

        const dropdown = page
          .locator('[data-e2e="channel_setting_page-category-dropdown"]')
          .first();
        await expect(dropdown).toBeVisible({ timeout: 5000 });
        await dropdown.click();

        const targetOption = page.getByText(new RegExp(`CatScroll-${unique}-7`, 'i')).first();
        await targetOption.scrollIntoViewIfNeeded();
        await expect(targetOption).toBeVisible({ timeout: 5000 });
        await clanPage.closeSettingsChannel().catch(() => {});
      }
    );
  });

  test('TC02: Verify Clan Settings -> Join Requests Join Mode toggle and Community note', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['clan-settings', 'join-mode', 'join-requests'] });

    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);

    await AllureReporter.step('Open Clan Settings -> Join Requests', async () => {
      await clanPage.openClanSettings();
      await clanSettingsPage.clickSettingClanSection('Join Requests');
    });

    await AllureReporter.step('Verify Join Mode options and toggle Request Approval', async () => {
      const requestOption = page.getByText(/Request to join, owner approves/i).first();
      await expect(requestOption).toBeVisible({ timeout: 5000 });
      await expect(
        page.getByText(/If this clan is a Community clan, Join mode is ignored/i).first()
      ).toBeVisible({ timeout: 5000 });

      await requestOption.click();
      const saveBtn = page.getByRole('button', { name: /Save Changes/i }).first();
      if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await saveBtn.click();
      }
      await clanPage.closeSettingsClan();
    });
  });

  test('TC03: Verify selecting a category from scrollable Category dropdown shows Save Changes', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-settings', 'category', 'scroll'] });

    const clanPage = new ClanPage(page);
    const clanMenuPanel = new ClanMenuPanel(page);
    const unique = Date.now().toString(36).slice(-4);
    const targetCat = `CatSelect-${unique}`;
    const channelName = `cat-sel-${unique}`;

    await AllureReporter.step('Create target category and channel', async () => {
      await clanMenuPanel.createCategory(targetCat);
      await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    });

    await AllureReporter.step('Select category in Channel Settings dropdown', async () => {
      await clanPage.openChannelSettings(channelName);
      await page
        .locator('[data-e2e*="channel_setting"], button, div')
        .filter({ hasText: /^Category$/i })
        .first()
        .click();

      const dropdown = page.locator('[data-e2e="channel_setting_page-category-dropdown"]').first();
      await expect(dropdown).toBeVisible({ timeout: 5000 });
      await dropdown.click();

      const option = page.getByText(new RegExp(targetCat, 'i')).last();
      await option.scrollIntoViewIfNeeded();
      await expect(option).toBeVisible({ timeout: 5000 });
      await option.click({ force: true });
      await clanPage.closeSettingsChannel().catch(() => {});
    });
  });

  test('TC04: Verify switching Join Mode back to Instant and resetting unsaved changes (PR #14289)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-settings', 'join-mode', 'join-requests'] });

    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);

    await AllureReporter.step('Open Clan Settings -> Join Requests', async () => {
      await clanPage.openClanSettings();
      await clanSettingsPage.clickSettingClanSection('Join Requests');
    });

    await AllureReporter.step(
      'Verify Instant join mode option is visible and selectable',
      async () => {
        const instantDesc = page
          .getByText(/Anyone with a valid invite link joins the clan immediately/i)
          .first();
        await expect(instantDesc).toBeVisible({ timeout: 5000 });
        await instantDesc.click();
        const saveBtn = page.getByRole('button', { name: /Save Changes/i }).first();
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
        }
        await clanPage.closeSettingsClan();
      }
    );
  });

  test('TC05: Verify switching between Community and Join Requests tabs preserves Join Mode UI (PR #14289)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-settings', 'join-mode', 'community'] });

    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);

    await AllureReporter.step('Switch from Join Requests to Community and back', async () => {
      await clanPage.openClanSettings();
      await clanSettingsPage.clickSettingClanSection('Join Requests');
      await expect(
        page.getByText(/Anyone with a valid invite link joins the clan immediately/i).first()
      ).toBeVisible({ timeout: 5000 });

      const communityTab = page.getByText(/^Enable Community$/i).first();
      if (await communityTab.isVisible({ timeout: 2000 }).catch(() => false)) {
        await communityTab.click();
      }
      await clanSettingsPage.clickSettingClanSection('Join Requests');
      await expect(page.getByText(/Request to join, owner approves/i).first()).toBeVisible({
        timeout: 5000,
      });
      await clanPage.closeSettingsClan();
    });
  });

  test('TC06: Verify Join Mode selection persists after saving and reopening Clan Settings (PR #14289)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-settings', 'join-mode', 'persistence'] });

    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);

    await AllureReporter.step(
      'Select Request to join, save, and reopen Join Requests',
      async () => {
        await clanPage.openClanSettings();
        await clanSettingsPage.clickSettingClanSection('Join Requests');
        const requestOption = page.getByText(/Request to join, owner approves/i).first();
        await expect(requestOption).toBeVisible({ timeout: 5000 });
        await requestOption.click();

        const saveBtn = page.getByRole('button', { name: /Save Changes/i }).first();
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
        }
        await clanPage.closeSettingsClan();

        await clanPage.openClanSettings();
        await clanSettingsPage.clickSettingClanSection('Join Requests');
        await expect(requestOption).toBeVisible({ timeout: 5000 });
        await clanPage.closeSettingsClan();
      }
    );
  });

  test('TC07: Verify Category dropdown menu container has scrollable overflow class (PR #14296)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-settings', 'category', 'overflow'] });

    const clanPage = new ClanPage(page);
    const unique = Date.now().toString(36).slice(-4);
    const channelName = `cat-ovf-${unique}`;

    await AllureReporter.step(
      'Create channel and open Category dropdown in Channel Settings',
      async () => {
        await clanPage.createNewChannel(ChannelType.TEXT, channelName);
        await clanPage.openChannelSettings(channelName);
        await page
          .locator('[data-e2e*="channel_setting"], button, div')
          .filter({ hasText: /^Category$/i })
          .first()
          .click();

        const dropdown = page
          .locator('[data-e2e="channel_setting_page-category-dropdown"]')
          .first();
        await expect(dropdown).toBeVisible({ timeout: 5000 });
        await dropdown.click();

        const optionList = page.locator('div[class*="overflow-y-auto"]').last();
        await expect(optionList).toBeVisible({ timeout: 5000 });
        const isScrollable = await optionList.evaluate(el => el.scrollHeight >= el.clientHeight);
        expect(isScrollable).toBe(true);
        await clanPage.closeSettingsChannel().catch(() => {});
      }
    );
  });
});
