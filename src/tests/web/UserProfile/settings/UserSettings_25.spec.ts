import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('User Settings - Language, Chat, Notifications, Devices & Shortcuts', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account8;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.userProfile,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('TC01: Switch app language from English to Vietnamese and restore English', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'language', 'i18n'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await profilePage.openLanguageTab();

    await profilePage.selectLanguage('Tiếng Việt');
    await expect(page.getByText(/Ngôn ngữ|Cài đặt ứng dụng/i).first()).toBeVisible({
      timeout: 5000,
    });

    await profilePage.selectLanguage('English');
    await profilePage.verifyLanguageTabText('Language');
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC02: Open Chat settings tab and verify chat setting options render', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'chat-settings'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();

    const chatTab = page.getByText(/^Chat$/i).first();
    await expect(chatTab).toBeVisible({ timeout: 5000 });
    await chatTab.click();

    await expect(page.getByRole('heading', { name: /Chat/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC03: Open Notifications settings tab and verify notification controls render', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'notifications'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();

    const notiTab = page.getByText(/^Notifications$/i).first();
    await expect(notiTab).toBeVisible({ timeout: 5000 });
    await notiTab.click();

    await expect(page.getByRole('heading', { name: /Notifications/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC04: Open Keyboard Shortcuts tab in User Settings and verify shortcut list', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'keyboard-shortcuts'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();

    const shortcutsTab = page.getByText(/Keyboard shortcuts/i).first();
    await expect(shortcutsTab).toBeVisible({ timeout: 5000 });
    await shortcutsTab.click();

    await expect(page.getByText(/Keyboard Shortcuts|Navigation|Ctrl/i).first()).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC05: Trigger Keyboard Shortcuts modal via Control+/ outside composer', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['keyboard-shortcuts', 'shortcut-key'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await page.locator('body').click({ position: { x: 10, y: 10 } });

    await page.keyboard.press('Control+Slash');
    const modal = page.getByText(/Keyboard Shortcuts/i).first();
    await expect(modal).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC06: Open Devices tab in Account Settings and verify sessions section renders', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'devices'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();

    const devicesTab = page.getByText(/^Devices$/i).first();
    await expect(devicesTab).toBeVisible({ timeout: 5000 });
    await devicesTab.click();

    await expect(page.getByText(/Devices|Current Device|Active/i).first()).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC07: Open Quick Switcher via Control+K and filter general channel', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['quick-switcher', 'keyboard-shortcuts'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await page.keyboard.press('Control+KeyK');

    const searchInput = page
      .getByPlaceholder(/Where would you like to go|Search/i)
      .filter({ visible: true })
      .last();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('general');
    await expect(page.getByText(/general/i).first()).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape').catch(() => {});
  });
});
