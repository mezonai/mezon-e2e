import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Clan Management & Profile - Pro Plan Modals & Clan Icon Frame', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'ProPlanTest',
        suiteName: 'Clan Pro Plan & Frame',
      }),
      page
    );
    clanFactory.setClanUrl(
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, splitDomainAndPath(clanFactory.getClanUrl()).path)
    );
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    clanPage = new ClanPage(page);
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
    await clanFactory.cleanupClan(page);
    await AuthHelper.logout(page);
    await context.close();
  });

  test('TC01: Verify Clan Settings -> Clan Pro Icon Frame view and non-Pro lock state', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'clan-pro', 'frame'] });

    await AllureReporter.step('Open Clan Settings and navigate to Clan Pro tab', async () => {
      await clanPage.closeAllModals();
      await clanPage.openClanSettings();

      const clanProTab = page.getByText(/^Clan Pro$/i).first();
      await expect(clanProTab).toBeVisible({ timeout: 5000 });
      await clanProTab.click();
    });

    await AllureReporter.step(
      'Verify Clan Icon Frame heading, non-Pro notice, and No frame tile',
      async () => {
        await expect(page.getByText(/^Clan Icon Frame$/i).first()).toBeVisible({ timeout: 5000 });
        await expect(
          page.getByText(/Choose a Pro decoration frame to display around your clan icon/i).first()
        ).toBeVisible({ timeout: 5000 });
        await expect(page.getByText(/^No frame$/i).first()).toBeVisible({ timeout: 5000 });

        await clanPage.closeSettingsClan();
      }
    );
  });

  test('TC02: Verify Enable Pro Plan modal in Clan Menu and Enable User Pro Plan in Footer Profile', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['pro-plan', 'clan-pro', 'user-pro'] });

    await AllureReporter.step('Open Clan Menu -> Enable Pro Plan and verify modal', async () => {
      await clanPage.closeAllModals();
      const clanHeader = page.locator('[data-e2e="clan_page-header-title-clan_name"]').first();
      await clanHeader.click();

      const enableProOption = page
        .locator('[data-e2e*="clan_page-header-modal_panel"]')
        .filter({ hasText: /Enable Pro Plan/i })
        .first();
      await expect(enableProOption).toBeVisible({ timeout: 5000 });
      await enableProOption.click();

      await expect(
        page.getByText(/Confirm Clan Pro|Enable Clan Pro|Clan Pro/i).first()
      ).toBeVisible({ timeout: 5000 });

      const modalOverlay = page.locator('div.bg-modal-overlay, [role="dialog"]').last();
      const closeModalBtn = modalOverlay
        .locator('button')
        .filter({ hasText: /Cancel|Close|Đóng|Hủy/i })
        .first()
        .or(modalOverlay.locator('button[aria-label="Close"], button:has(svg)').first());
      if (await closeModalBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await closeModalBtn.click({ force: true });
      } else {
        await page.keyboard.press('Escape');
      }
      await expect(modalOverlay)
        .toBeHidden({ timeout: 5000 })
        .catch(() => {});
    });

    await AllureReporter.step(
      'Open Footer Profile popover and verify Enable User Pro Plan button/modal',
      async () => {
        await clanPage.closeAllModals();
        const footerAvatar = page
          .locator('[data-e2e="user_setting-profile-user_status"], [data-e2e*="footer_profile"]')
          .first();
        await expect(footerAvatar).toBeVisible({ timeout: 5000 });
        await footerAvatar.click();

        const userProBtn = page.getByText(/Enable User Pro Plan/i).first();
        await expect(userProBtn).toBeVisible({ timeout: 5000 });
        await userProBtn.click();

        await expect(page.getByText(/Confirm User Pro Plan|Enable User Pro/i).first()).toBeVisible({
          timeout: 5000,
        });
        await page.keyboard.press('Escape');
      }
    );
  });
});
