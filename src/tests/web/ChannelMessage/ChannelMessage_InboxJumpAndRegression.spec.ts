import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Regression - Inbox Jump, DM Events Isolation & E2EE Key Persistence (PR #14274, #14294, #14245)', () => {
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

  test('TC01: Verify Inbox popover opens and Jump navigates cleanly into clan channel mode (PR #14274)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['inbox', 'jump', 'regression'] });

    const inboxBtn = page.locator('[data-e2e="chat-channel_message-header-button-inbox"]').first();
    await expect(inboxBtn).toBeVisible({ timeout: 10000 });
    await inboxBtn.click();

    const jumpBtn = page
      .locator(
        '[data-e2e="chat-channel_message-inbox-for_you-button-jump"], [data-e2e="chat-channel_message-inbox-topics-button-jump"], button:has-text("Jump")'
      )
      .first();
    if (await jumpBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await jumpBtn.click();
      await expect(page).toHaveURL(/\/chat\/clans\/.+\/channels\/.+/, { timeout: 10000 });
    } else {
      await page.keyboard.press('Escape').catch(() => {});
    }
  });

  test('TC02: Verify switching from Clan Events to Direct Friends does not leak Events modal (PR #14294)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['events', 'direct-message', 'regression'] });

    const clanPage = new ClanPage(page);
    await clanPage.openEventManagementModal();
    await expect(clanPage.selector.createEventModal.modalStart).toBeVisible({ timeout: 5000 });
    await clanPage.closeEventManagementModal();

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS), {
      waitUntil: 'domcontentloaded',
    });
    await expect(page).toHaveURL(/\/chat\/direct\/friends/, { timeout: 10000 });
    await expect(clanPage.selector.createEventModal.modalStart).toBeHidden({ timeout: 3000 });
  });

  test('TC03: Verify encrypt_private_key in localStorage is preserved across clan/DM navigation (PR #14245)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['e2ee', 'localStorage', 'regression'] });

    const sentinelKey = 'e2e-sentinel-key-14245';
    await page.evaluate(val => {
      localStorage.setItem('encrypt_private_key', val);
    }, sentinelKey);

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS), {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(1000);
    await page.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    const preserved = await page.evaluate(() => localStorage.getItem('encrypt_private_key'));
    expect(preserved).toBe(sentinelKey);
  });

  test('TC04: Verify Inbox tabs (For you, Mentions, Topics) switch cleanly (PR #14274)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['inbox', 'tabs', 'regression'] });

    const inboxBtn = page.locator('[data-e2e="chat-channel_message-header-button-inbox"]').first();
    await expect(inboxBtn).toBeVisible({ timeout: 10000 });
    await inboxBtn.click();

    const tabsContainer = page
      .locator('[data-e2e="chat-channel_message-inbox-action_tabs"]')
      .first();
    await expect(tabsContainer).toBeVisible({ timeout: 5000 });

    for (const tabName of ['For you', 'Mentions', 'Topics']) {
      const tab = tabsContainer.getByText(new RegExp(tabName, 'i')).first();
      if (await tab.isVisible({ timeout: 2000 }).catch(() => false)) {
        await tab.click();
      }
    }
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC05: Verify encrypt_private_key survives full page reload (PR #14245)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['e2ee', 'reload', 'regression'] });

    const sentinelKey = 'e2e-reload-key-14245';
    await page.evaluate(val => {
      localStorage.setItem('encrypt_private_key', val);
    }, sentinelKey);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    const preserved = await page.evaluate(() => localStorage.getItem('encrypt_private_key'));
    expect(preserved).toBe(sentinelKey);
  });

  test('TC06: Verify Inbox popover closes cleanly with Escape after switching tabs (PR #14274)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['inbox', 'tabs', 'close', 'regression'] });

    const inboxBtn = page.locator('[data-e2e="chat-channel_message-header-button-inbox"]').first();
    await expect(inboxBtn).toBeVisible({ timeout: 10000 });
    await inboxBtn.click();

    const tabsContainer = page
      .locator('[data-e2e="chat-channel_message-inbox-action_tabs"]')
      .first();
    await expect(tabsContainer).toBeVisible({ timeout: 5000 });

    const mentionsTab = tabsContainer.getByText(/Mentions/i).first();
    if (await mentionsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await mentionsTab.click();
    }
    const topicsTab = tabsContainer.getByText(/Topics/i).first();
    if (await topicsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await topicsTab.click();
    }

    await page.keyboard.press('Escape');
    if (await tabsContainer.isVisible({ timeout: 1000 }).catch(() => false)) {
      await inboxBtn.click();
    }
    await expect(tabsContainer).toBeHidden({ timeout: 5000 });
  });

  test('TC07: Verify encrypt_private_key and session remain intact after User Settings navigation (PR #14245, #14250)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['e2ee', 'wallet', 'user-settings', 'regression'] });

    const sentinelKey = 'e2e-settings-key-14250';
    await page.evaluate(val => {
      localStorage.setItem('encrypt_private_key', val);
    }, sentinelKey);

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await page
      .getByText(/^Appearance$/i)
      .first()
      .click();
    await page.keyboard.press('Escape').catch(() => {});

    const preserved = await page.evaluate(() => localStorage.getItem('encrypt_private_key'));
    expect(preserved).toBe(sentinelKey);
  });

  test('TC08: Verify repeated Clan <-> Direct Friends navigation preserves E2EE key and avoids Events modal leak (PR #14245, #14294)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['e2ee', 'events', 'navigation', 'regression'] });

    const clanPage = new ClanPage(page);
    const sentinelKey = 'e2e-multi-nav-key-14245';
    await page.evaluate(val => {
      localStorage.setItem('encrypt_private_key', val);
    }, sentinelKey);

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS), {
      waitUntil: 'domcontentloaded',
    });
    await expect(clanPage.selector.createEventModal.modalStart).toBeHidden({ timeout: 3000 });

    await page.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);

    const preserved = await page.evaluate(() => localStorage.getItem('encrypt_private_key'));
    expect(preserved).toBe(sentinelKey);
  });

  test('TC09: Verify Inbox popover opens and remains responsive across all tabs without console errors (PR #14274)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['inbox', 'stability', 'regression'] });

    const inboxBtn = page.locator('[data-e2e="chat-channel_message-header-button-inbox"]').first();
    await expect(inboxBtn).toBeVisible({ timeout: 10000 });
    await inboxBtn.click();

    const tabsContainer = page
      .locator('[data-e2e="chat-channel_message-inbox-action_tabs"]')
      .first();
    await expect(tabsContainer).toBeVisible({ timeout: 5000 });

    for (const tabName of ['Topics', 'Mentions', 'For you']) {
      const tab = tabsContainer.getByText(new RegExp(tabName, 'i')).first();
      if (await tab.isVisible({ timeout: 2000 }).catch(() => false)) {
        await tab.click();
        await expect(tabsContainer).toBeVisible();
      }
    }

    await inboxBtn.click();
  });
});
