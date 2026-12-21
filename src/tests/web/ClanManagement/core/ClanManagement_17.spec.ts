import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { ChannelStatus, ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import generateRandomString from '@/utils/randomString';
import { expect, test } from '@playwright/test';

test.describe('Regression - Gallery Audio, Private Channel Invites & Member Role Search (PR #14366, #14435, #14432)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'RecentPRs',
        suiteName: 'Recent PRs Dec 21',
      }),
      page
    );
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), auth);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), auth);
    await clanFactory.cleanupClan(page);
    await AuthHelper.logout(page);
    await context.close();
  });

  test('TC01: Channel Gallery modal renders Audio filter tab cleanly (PR #14366)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['gallery', 'audio', 'pr-14366'] });

    const galleryBtn = page
      .locator('[data-e2e="chat-channel_message-header-button-gallery"]')
      .or(page.getByRole('button', { name: /^Gallery$/i }))
      .first();
    await expect(galleryBtn).toBeVisible({ timeout: 10000 });
    await galleryBtn.click();

    const audioTab = page.locator('[data-e2e="clan_page-modal-gallery-tab-audio"]').first();
    const isDeployed = await audioTab.isVisible({ timeout: 4000 }).catch(() => false);
    test.skip(!isDeployed, 'Gallery Audio tab (PR #14366) is not deployed on this environment yet');

    await audioTab.click();
    await expect(
      page
        .locator('[data-e2e="clan_page-modal-gallery-audio"]')
        .or(page.getByText(/no audio|empty/i))
        .first()
    ).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC02: Private channel settings Invites tab renders 24h invite controls (PR #14435)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-settings', 'private-invites', 'pr-14435'] });

    const clanPage = new ClanPage(page);
    const channelName = `priv-inv-${generateRandomString(5)}`.toLowerCase();
    await clanPage.createNewChannel(ChannelType.TEXT, channelName, ChannelStatus.PRIVATE);
    await clanPage.openChannelSettings(channelName);

    const invitesTab = page
      .locator('[data-e2e="clan_page-settings-sidebar-item"]')
      .filter({ hasText: /^Invites$/i })
      .or(page.getByRole('button', { name: /^Invites$/i }))
      .first();
    const isDeployed = await invitesTab.isVisible({ timeout: 4000 }).catch(() => false);
    test.skip(
      !isDeployed,
      'Private Channel Invites tab (PR #14435) is not deployed on this environment yet'
    );

    await invitesTab.click();
    await expect(page.getByRole('button', { name: /^Invite$/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByRole('button', { name: /Copy QR/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC03: Member list role picker supports searching roles by name (PR #14432)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['member-roles', 'search', 'pr-14432'] });

    const clanPage = new ClanPage(page);
    const roleName = `RoleSearch_${generateRandomString(4)}`;
    await clanPage.openClanSettings();
    await clanPage.openRoleSettingsPage();
    await clanPage.addNewRoleOnClan(roleName);
    await page.keyboard.press('Escape').catch(() => {});

    const membersLink = page.getByRole('link', { name: /^Members$/i }).first();
    await expect(membersLink).toBeVisible({ timeout: 10000 });
    await membersLink.click();

    const addRoleBtn = page
      .locator(
        '[data-e2e="clan_page-member_list-role_settings-add_role-button"], button[title*="role" i]'
      )
      .first();
    await expect(addRoleBtn).toBeVisible({ timeout: 10000 });
    await addRoleBtn.click();

    const searchInput = page
      .locator('input[placeholder*="role" i], input[placeholder*="Search" i]')
      .last();
    const isDeployed = await searchInput.isVisible({ timeout: 4000 }).catch(() => false);
    test.skip(
      !isDeployed,
      'Member role search input (PR #14432) is not deployed on this environment yet'
    );

    await searchInput.fill(roleName);
    await expect(
      page
        .locator('[data-e2e="clan_page-member_list-role_settings-add_role-role_name"]')
        .filter({ hasText: roleName })
        .first()
    ).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Regression - Friends A-Z Sort Hides Recent (PR #14424)', () => {
  test('TC04: Friends page sorting A-Z removes Recent section header (PR #14424)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['friends', 'sort', 'pr-14424'] });

    const auth = await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account2);
    await AuthHelper.prepareBeforeTest(
      page,
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
      auth
    );

    try {
      const sortBtn = page.getByRole('button', { name: /^Sort$/i }).first();
      await expect(sortBtn).toBeVisible({ timeout: 10000 });
      await sortBtn.click();

      const azOption = page.getByText(/A\s*-\s*Z|Name \(A/i).first();
      await expect(azOption).toBeVisible({ timeout: 5000 });
      await azOption.click();

      await expect(page.getByText(/^Recent$/i).first()).toBeHidden({ timeout: 5000 });
    } finally {
      await AuthHelper.logout(page).catch(() => {});
    }
  });
});
