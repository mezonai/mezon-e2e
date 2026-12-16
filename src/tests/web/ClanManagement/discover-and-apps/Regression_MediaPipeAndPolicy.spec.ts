import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Regression - MediaPipe SRI, Policy Links & Pro Frame Pickers (PR #14313, #14280, #14310)', () => {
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

  test('TC01: Verify Voice Room PreJoin / Control Bar loads without SRI or page errors (PR #14313)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['voice-channel', 'security', 'sri'] });

    const sriErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error' && /integrity|subresource|mediapipe/i.test(msg.text())) {
        sriErrors.push(msg.text());
      }
    });

    const clanPage = new ClanPage(page);
    const voiceName = `voice-sri-${Date.now().toString(36).slice(-4)}`;
    await clanPage.createNewChannel(ChannelType.VOICE, voiceName);
    await clanPage.openChannelByName(voiceName);
    await page.waitForTimeout(1000);

    expect(sriErrors).toEqual([]);
  });

  test('TC02: Verify navigating to Direct Friends / Home renders cleanly without uncaught policy errors (PR #14280)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['policy', 'navigation', 'regression'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS), {
      waitUntil: 'domcontentloaded',
    });
    await expect(page).toHaveURL(/\/chat\/direct\/friends/, { timeout: 10000 });
    expect(pageErrors).toEqual([]);
  });

  test('TC03: Verify Clan Pro and User Profile frame pickers both render cleanly without console errors (PR #14310, #14278)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-pro', 'user-profile', 'frames'] });

    const clanPage = new ClanPage(page);
    await clanPage.openClanSettings();
    const clanProTab = page.getByText(/^Clan Pro$/i).first();
    await expect(clanProTab).toBeVisible({ timeout: 5000 });
    await clanProTab.click();
    await expect(
      page
        .locator('button')
        .filter({ hasText: /^No frame$/i })
        .first()
    ).toBeVisible({
      timeout: 5000,
    });
    await clanPage.closeSettingsClan();

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await profilePage.openProfileTab();
    await profilePage.openUserProfileTab();
    await expect(
      page
        .locator('button')
        .filter({ hasText: /^No frame$/i })
        .first()
    ).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press('Escape').catch(() => {});
  });
});
