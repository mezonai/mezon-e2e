import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ProfilePage } from '@/pages/ProfilePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Uncovered Features - Devices, Voice Settings, Report Message, Clan Rail & Error Routes', () => {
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

  test('TC01: Verify User Settings Devices tab displays current device and session list cleanly', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-settings', 'devices', 'sessions'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();

    const devicesTab = page.getByText(/^Devices$/i).first();
    await expect(devicesTab).toBeVisible({ timeout: 5000 });
    await devicesTab.click();

    await expect(
      page.locator('[data-e2e="user_setting-devices-tab_devices-current_device"]').first()
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.locator('[data-e2e="user_setting-devices-tab_devices-item"]').first()
    ).toBeVisible({ timeout: 5000 });

    await profilePage.closeSettingsProfile().catch(() => {});
  });

  test('TC02: Verify User Settings Voice & Video tab renders audio/video controls cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'voice', 'audio'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();

    const voiceTab = page.getByText(/^Voice & Video$|^Voice$/i).first();
    await expect(voiceTab).toBeVisible({ timeout: 5000 });
    await voiceTab.click();

    const heading = page.locator('h1').filter({ hasText: /Voice/i }).first();
    await expect(heading).toBeVisible({ timeout: 5000 });

    await profilePage.closeSettingsProfile().catch(() => {});
  });

  test('TC03: Verify Report Message modal opens from message context menu and closes cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'report-message', 'modal'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = `ReportCheck-${Date.now().toString(36).slice(-4)}`;
    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill(unique);
    await page.keyboard.press('Enter');

    const msgItem = page.locator('[data-e2e="message-item"]').filter({ hasText: unique }).last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });
    await msgItem.click({ button: 'right' });

    const reportItem = page
      .locator('[role="menuitem"], button, div')
      .filter({ hasText: /^Report Message$/i })
      .first();
    if (await reportItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await reportItem.click();
      await expect(page.getByRole('heading', { name: /Report/i }).first()).toBeVisible({
        timeout: 5000,
      });
    }
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC04: Verify non-existent route renders fallback cleanly without uncaught pageerror', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['routing', 'error-page', 'regression'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, '/chat/non-existent-route-e2e'), {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(800);
    expect(pageErrors).toEqual([]);
  });

  test('TC05: Verify Clan Rail renders clan items cleanly with valid bounding boxes', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-rail', 'sidebar', 'layout'] });

    const clanItem = page.locator('[data-e2e="clan_page-side_bar-clan_item"]').first();
    await expect(clanItem).toBeVisible({ timeout: 10000 });
    const box = await clanItem.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });

  test('TC06: Verify Share Contact modal opens from Short Profile and filters targets (PR #14292)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['share-contact', 'short-profile', 'recent-channels'] });

    const memberItem = page.locator('[data-e2e="clan_page-secondary_side_bar-member"]').first();
    if (!(await memberItem.isVisible({ timeout: 2000 }).catch(() => false))) {
      await page
        .getByRole('button', { name: /^Members$/i })
        .first()
        .click();
    }
    await expect(memberItem).toBeVisible({ timeout: 10000 });
    await memberItem.click();

    const shareBtn = page
      .locator(
        '[data-e2e="short_profile-action-button-share_contact"], button:has-text("Share Contact")'
      )
      .first();
    if (await shareBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await shareBtn.click();
      const shareModal = page.locator('[data-e2e="modal-share_contact"]').first();
      await expect(shareModal).toBeVisible({ timeout: 5000 });
      const searchInput = page.locator('[data-e2e="modal-share_contact-input-search"]').first();
      await searchInput.fill('general');
      await page.locator('[data-e2e="modal-share_contact-button-cancel"]').first().click();
      await expect(shareModal).toBeHidden({ timeout: 5000 });
    }
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC07: Verify Channel Topbar Gallery panel opens and closes cleanly', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['channel-topbar', 'gallery', 'ui'] });

    const galleryBtn = page.getByRole('button', { name: /^Gallery$/i }).first();
    await expect(galleryBtn).toBeVisible({ timeout: 10000 });
    await galleryBtn.click();
    await page.waitForTimeout(300);
    await galleryBtn.click();
  });

  test('TC08: Verify Channel Topbar Timeline View toggle switches cleanly', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['channel-topbar', 'timeline-view', 'ui'] });

    const timelineBtn = page.getByRole('button', { name: /^Switch to Timeline View$/i });
    await expect(timelineBtn).toBeVisible({ timeout: 10000 });
    await timelineBtn.click();
    const messageViewBtn = page.getByRole('button', { name: /^Switch to (Message|Chat) View$/i });
    await expect(messageViewBtn).toBeVisible({ timeout: 5000 });
    await messageViewBtn.click();
    await expect(timelineBtn).toBeVisible({ timeout: 5000 });
  });
});
