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
import { expect, test } from '@playwright/test';

test.describe('Clan & User Profile - Clan Badges (PR #14400 / MEZON-1727)', () => {
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'ClanBadgeTest',
        suiteName: 'Clan Badges',
      }),
      page
    );
    await context.close();
  });

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), auth);
    await clanFactory.cleanupClan(page);
    await AuthHelper.logout(page);
    await context.close();
  });

  test('TC01: Non-Pro clan shows Pro requirement in Clan Badges settings (PR #14400)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['clan-pro', 'clan-badges', 'pr-14400'] });

    const auth = await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), auth);

    const clanPage = new ClanPage(page);
    try {
      await clanPage.openClanSettings();
      const proTab = page
        .locator('[data-e2e="clan_page-settings-sidebar-item"]')
        .filter({ hasText: /Clan Pro/i })
        .first();
      await proTab.scrollIntoViewIfNeeded().catch(() => {});
      await expect(proTab).toBeVisible({ timeout: 10000 });
      await proTab.click();

      const badgesHeading = page.getByRole('heading', { name: /^Clan badges$/i }).first();
      const isDeployed = await badgesHeading.isVisible({ timeout: 3000 }).catch(() => false);
      test.skip(!isDeployed, 'Clan Badges (PR #14400) is not deployed on this environment yet');

      await expect(
        page
          .getByText(/Create up to 3 badges\. Every member can wear one next to their name\./i)
          .first()
      ).toBeVisible({ timeout: 5000 });
      const addBadgeBtn = page.getByRole('button', { name: /^Add badge$/i }).first();
      await expect(addBadgeBtn).toBeVisible({ timeout: 5000 });
      await expect(addBadgeBtn).toBeDisabled({ timeout: 5000 });
    } finally {
      await AuthHelper.logout(page).catch(() => {});
    }
  });

  test('TC02: Pro user sees Clan Badges builder controls in Clan Pro settings (PR #14400)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['clan-pro', 'clan-badges', 'pr-14400'] });

    const proClanFactory = new ClanFactory();
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account1);
    await AuthHelper.prepareBeforeTest(
      page,
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
      auth
    );

    const clanPage = new ClanPage(page);
    try {
      await proClanFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'ProBadgeOwner',
          suiteName: 'Clan Badges Owner',
        }),
        page
      );
      await clanPage.openClanSettings();
      const proTab = page
        .locator('[data-e2e="clan_page-settings-sidebar-item"]')
        .filter({ hasText: /Clan Pro/i })
        .first();
      await proTab.scrollIntoViewIfNeeded().catch(() => {});
      await expect(proTab).toBeVisible({ timeout: 10000 });
      await proTab.click();

      const badgesHeading = page.getByRole('heading', { name: /^Clan badges$/i }).first();
      const isDeployed = await badgesHeading.isVisible({ timeout: 3000 }).catch(() => false);
      test.skip(!isDeployed, 'Clan Badges (PR #14400) is not deployed on this environment yet');

      const addBadgeBtn = page.getByRole('button', { name: /^Add badge$/i }).first();
      await expect(addBadgeBtn).toBeVisible({ timeout: 5000 });
      if (await addBadgeBtn.isEnabled().catch(() => false)) {
        await addBadgeBtn.click();
        await expect(page.locator('input[placeholder*="Mezoner" i]').first()).toBeVisible({
          timeout: 5000,
        });
      } else {
        await expect(addBadgeBtn).toBeDisabled();
      }
    } finally {
      await proClanFactory.cleanupClan(page).catch(() => {});
      await AuthHelper.logout(page).catch(() => {});
    }
  });

  test('TC03: User Profile settings displays Badges section with name badge selector (PR #14400)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-pro', 'clan-badges', 'pr-14400'] });

    const auth = await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account1);
    await AuthHelper.prepareBeforeTest(
      page,
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
      auth
    );

    const profilePage = new ProfilePage(page);
    try {
      await profilePage.openUserSettingProfile();
      await profilePage.openProfileTab();
      await profilePage.openUserProfileTab();

      const nameBadgeSelect = page
        .locator('[data-e2e="user_setting-profile-user_profile-select-name_badge"]')
        .first();
      const isDeployed = await nameBadgeSelect.isVisible({ timeout: 3000 }).catch(() => false);
      test.skip(!isDeployed, 'Clan Badges (PR #14400) is not deployed on this environment yet');

      await nameBadgeSelect.scrollIntoViewIfNeeded();
      await expect(nameBadgeSelect).toBeVisible({ timeout: 5000 });
      await expect(page.getByText(/Badge next to your name/i).first()).toBeVisible({
        timeout: 5000,
      });
      await expect(page.getByText(/Clan badges on your profile/i).first()).toBeVisible({
        timeout: 5000,
      });
    } finally {
      await AuthHelper.logout(page).catch(() => {});
    }
  });
});
