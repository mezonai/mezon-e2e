import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('User Profile - DM Modal Layout & Clan Dropdown Z-Index (PR #14360)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account6;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.clanProfile,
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

  test('TC01: Verify DM User Profile Modal renders desktop layout cleanly without horizontal overflow (PR #14360)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'dm', 'layout', 'pr-14360'] });

    const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
    await page.goto(friendsUrl, { waitUntil: 'domcontentloaded' });

    // Open a DM conversation or right-click a friend to view DM User Profile modal
    const dmItem = page.locator('a[href*="/chat/direct/message/"]').first();
    if (await dmItem.isVisible({ timeout: 10000 }).catch(() => false)) {
      await dmItem.click();
    } else {
      const firstDmText = page.getByText('thang.thieuquang+01').first();
      await expect(firstDmText).toBeVisible({ timeout: 15000 });
      await firstDmText.click();
    }

    // Wait for DM right-hand profile panel or open via header button
    const profileSection = page
      .locator('div')
      .filter({ hasText: /Member Since|About Me/i })
      .last();
    if (!(await profileSection.isVisible({ timeout: 5000 }).catch(() => false))) {
      const showProfileBtn = page
        .locator('[data-e2e*="user_profile"], button[title*="Profile" i]')
        .first();
      if (await showProfileBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await showProfileBtn.click();
      }
    }
    await expect(profileSection).toBeVisible({ timeout: 10000 });

    const layoutCheck = await profileSection.evaluate(el => {
      const container = el.parentElement?.parentElement || el;
      const rect = container.getBoundingClientRect();
      return {
        width: rect.width,
        height: rect.height,
        noHorizontalOverflow: container.scrollWidth <= container.clientWidth + 4,
      };
    });
    expect(layoutCheck.width).toBeGreaterThan(200);
    expect(layoutCheck.height).toBeGreaterThan(100);
    expect(layoutCheck.noHorizontalOverflow).toBe(true);
  });

  test('TC02: Verify Clan Profile selector dropdown renders above preview card (z-index) (PR #14360)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['user-profile', 'clan-profile', 'z-index', 'pr-14360'],
    });

    const profilePage = new ProfilePage(page);
    await profilePage.openUserSettingProfile();
    await profilePage.openProfileTab();
    await profilePage.openClanProfileTab();

    // Open the react-select clan selector dropdown in SettingRightClanProfile
    const selectControl = page
      .getByText(/Choose a clan/i)
      .locator('..')
      .locator('[class*="-control"]')
      .first();
    await expect(selectControl).toBeVisible({ timeout: 10000 });
    await selectControl.click();

    const option = page
      .locator('[class*="-menu"] [class*="-option"], [role="option"]')
      .filter({ hasText: clanFactory.getClanName() })
      .first();
    await expect(option).toBeVisible({ timeout: 5000 });

    const isNotCovered = await option.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const topEl = document.elementFromPoint(cx, cy);
      return Boolean(topEl && (el === topEl || el.contains(topEl) || topEl.contains(el)));
    });
    expect(isNotCovered).toBe(true);
  });
});
