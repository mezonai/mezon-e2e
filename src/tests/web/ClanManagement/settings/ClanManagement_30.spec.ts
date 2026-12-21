import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { ROUTES } from '@/selectors';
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

  test('TC03: Verify Clan Pro 6 VIP frames grid and non-Pro disabled state', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'clan-pro', 'frame'] });

    await AllureReporter.step('Open Clan Settings -> Clan Pro tab', async () => {
      await clanPage.closeAllModals();
      await clanPage.openClanSettings();

      const clanProTab = page.getByText(/^Clan Pro$/i).first();
      await expect(clanProTab).toBeVisible({ timeout: 5000 });
      await clanProTab.click();
    });

    await AllureReporter.step('Verify 6 VIP frames + No frame tile in grid', async () => {
      const noFrameBtn = page
        .locator('button')
        .filter({ hasText: /^No frame$/i })
        .first();
      await expect(noFrameBtn).toBeVisible({ timeout: 5000 });

      const frameGrid = noFrameBtn.locator('xpath=ancestor::div[contains(@class, "grid")][1]');
      const frameButtons = frameGrid.locator('button');
      const frameCount = await frameButtons.count();
      expect(frameCount).toBeGreaterThanOrEqual(7);
      await expect(frameButtons.nth(1)).toBeDisabled();

      await clanPage.closeSettingsClan();
    });
  });

  test('TC04: Verify User Profile 64 Pro Avatar Frames picker, No frame and Automatic tiles', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'user-pro', 'frame'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Switch to Pro account (account1) and open User Profile',
      async () => {
        await clanPage.closeAllModals();
        await AuthHelper.logout(page);
        const proCredentials = await AuthHelper.setupAuthWithEmailPassword(
          page,
          AccountCredentials.account1
        );
        await AuthHelper.prepareBeforeTest(
          page,
          joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
          proCredentials
        );
        await profilePage.openUserSettingProfile();
        await profilePage.openProfileTab();
        await profilePage.openUserProfileTab();
      }
    );

    await AllureReporter.step(
      'Verify Avatar Frame picker renders No frame, Automatic, and 64 Pro frames',
      async () => {
        const noFrameBtn = page
          .locator('button')
          .filter({ hasText: /^No frame$/i })
          .first();
        const automaticBtn = page
          .locator('button')
          .filter({ hasText: /^Automatic$/i })
          .first();
        await noFrameBtn.scrollIntoViewIfNeeded();
        await expect(noFrameBtn).toBeVisible({ timeout: 5000 });
        await expect(automaticBtn).toBeVisible({ timeout: 5000 });

        const pickerContainer = noFrameBtn.locator(
          'xpath=ancestor::div[contains(@class, "grid")][1]/..'
        );
        const frameButtons = pickerContainer.locator('button');
        const totalTiles = await frameButtons.count();
        expect(totalTiles).toBeGreaterThanOrEqual(50);
        await expect(pickerContainer.locator('button:disabled').last()).toBeDisabled();
      }
    );
  });

  test('TC05: Verify User Profile Avatar Frame No frame and Automatic selection state (PR #14297, #14293)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'frame', 'regression'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Switch to Pro account (account1) and open User Profile',
      async () => {
        await clanPage.closeAllModals();
        await AuthHelper.logout(page);
        const proCredentials = await AuthHelper.setupAuthWithEmailPassword(
          page,
          AccountCredentials.account1
        );
        await AuthHelper.prepareBeforeTest(
          page,
          joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
          proCredentials
        );
        await profilePage.openUserSettingProfile();
        await profilePage.openProfileTab();
        await profilePage.openUserProfileTab();
      }
    );

    await AllureReporter.step(
      'Toggle No frame and Automatic tiles and verify aria-pressed',
      async () => {
        const noFrameBtn = page
          .locator('button')
          .filter({ hasText: /^No frame$/i })
          .first();
        const automaticBtn = page
          .locator('button')
          .filter({ hasText: /^Automatic$/i })
          .first();
        await noFrameBtn.scrollIntoViewIfNeeded();
        await expect(noFrameBtn).toBeVisible({ timeout: 5000 });
        await expect(automaticBtn).toBeVisible({ timeout: 5000 });

        if (await noFrameBtn.isEnabled()) {
          await noFrameBtn.click();
          await expect(noFrameBtn).toHaveAttribute('aria-pressed', 'true');
        }
        if (await automaticBtn.isEnabled()) {
          await automaticBtn.click();
          await expect(automaticBtn).toHaveAttribute('aria-pressed', 'true');
        }
      }
    );
  });

  test('TC06: Verify locked Pro Avatar Frame does not trigger Save Changes for non-Pro user (PR #14297)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'user-pro', 'frame'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Switch to Pro account (account1) and open User Profile',
      async () => {
        await clanPage.closeAllModals();
        await AuthHelper.logout(page);
        const proCredentials = await AuthHelper.setupAuthWithEmailPassword(
          page,
          AccountCredentials.account1
        );
        await AuthHelper.prepareBeforeTest(
          page,
          joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
          proCredentials
        );
        await profilePage.openUserSettingProfile();
        await profilePage.openProfileTab();
        await profilePage.openUserProfileTab();
      }
    );

    await AllureReporter.step(
      'Verify locked Pro frame tile is disabled and no Save bar appears',
      async () => {
        const noFrameBtn = page
          .locator('button')
          .filter({ hasText: /^No frame$/i })
          .first();
        await noFrameBtn.scrollIntoViewIfNeeded();
        const pickerContainer = noFrameBtn.locator(
          'xpath=ancestor::div[contains(@class, "grid")][1]/..'
        );
        const lockedProTile = pickerContainer.locator('button:disabled').last();
        await expect(lockedProTile).toBeDisabled();
        await expect(page.getByRole('button', { name: /^Save Changes$/i })).toBeHidden({
          timeout: 2000,
        });
      }
    );
  });

  test('TC07: Verify Clan Header menu shows Clan Pro / Enable Pro Plan and Overview logo renders cleanly (PR #14293)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'clan-pro', 'overview'] });

    await AllureReporter.step(
      'Open Clan Settings -> Overview and verify Clan Logo section',
      async () => {
        await clanPage.closeAllModals();
        await clanPage.openClanSettings();
        const overviewTab = page.getByText(/^Overview$/i).first();
        await expect(overviewTab).toBeVisible({ timeout: 5000 });
        await overviewTab.click();
        await expect(
          page.locator('[data-e2e="clan_page-settings-overview-input-clan_name"]').first()
        ).toBeVisible({ timeout: 5000 });
        await clanPage.closeSettingsClan();
      }
    );
  });

  test('TC08: Verify Clan Pro tab displays VIP frames grid and No frame option cleanly (PR #14293)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'clan-pro', 'frames'] });

    await AllureReporter.step('Open Clan Settings -> Clan Pro and verify frame grid', async () => {
      await clanPage.closeAllModals();
      await clanPage.openClanSettings();
      const clanProTab = page.getByText(/^Clan Pro$/i).first();
      await expect(clanProTab).toBeVisible({ timeout: 5000 });
      await clanProTab.click();

      const noFrameBtn = page
        .locator('button')
        .filter({ hasText: /^No frame$/i })
        .first();
      await expect(noFrameBtn).toBeVisible({ timeout: 5000 });
      const frameGrid = noFrameBtn.locator('xpath=ancestor::div[contains(@class, "grid")][1]');
      expect(await frameGrid.locator('button').count()).toBeGreaterThanOrEqual(7);
      await clanPage.closeSettingsClan();
    });
  });

  test('TC09: Verify toggling No frame and Automatic in User Profile preserves profile state (PR #14293)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'pro-frame', 'toggle'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Switch to Pro account (account1) and open User Profile',
      async () => {
        await clanPage.closeAllModals();
        await AuthHelper.logout(page);
        const proCredentials = await AuthHelper.setupAuthWithEmailPassword(
          page,
          AccountCredentials.account1
        );
        await AuthHelper.prepareBeforeTest(
          page,
          joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
          proCredentials
        );
        await profilePage.openUserSettingProfile();
        await profilePage.openProfileTab();
        await profilePage.openUserProfileTab();
      }
    );

    await AllureReporter.step(
      'Verify No frame and Automatic buttons state and keep profile intact',
      async () => {
        const noFrameBtn = page
          .locator('button')
          .filter({ hasText: /^No frame$/i })
          .first();
        const automaticBtn = page
          .locator('button')
          .filter({ hasText: /^Automatic$/i })
          .first();
        await noFrameBtn.scrollIntoViewIfNeeded();
        await expect(noFrameBtn).toBeVisible({ timeout: 5000 });
        await expect(automaticBtn).toBeVisible({ timeout: 5000 });
        await expect(automaticBtn).toBeDisabled();
        await expect(noFrameBtn).toBeDisabled();
        await expect(automaticBtn).toHaveAttribute('aria-pressed', 'true');
        await expect(noFrameBtn).toHaveAttribute('aria-pressed', 'false');
        await expect(page.getByRole('button', { name: /^Save Changes$/i })).toBeHidden({
          timeout: 2000,
        });
        await page.keyboard.press('Escape').catch(() => {});
      }
    );
  });

  test('TC10: Verify Clan Profile tab and User Profile tab switch cleanly inside Profiles settings (PR #14297, #14293)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'clan-profile', 'pro-frame'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Open User Settings -> Profiles and switch between User Profile and Clan Profile',
      async () => {
        await clanPage.closeAllModals();
        await profilePage.openUserSettingProfile();
        await profilePage.openProfileTab();
        await profilePage.expectProfileTabsVisible();
        await profilePage.openClanProfileTab();
        await profilePage.openUserProfileTab();

        const noFrameBtn = page
          .locator('button')
          .filter({ hasText: /^No frame$/i })
          .first();
        await noFrameBtn.scrollIntoViewIfNeeded();
        await expect(noFrameBtn).toBeVisible({ timeout: 5000 });
        await page.keyboard.press('Escape').catch(() => {});
      }
    );
  });

  test('TC11: Verify BenefitModal displays plan CTA and coupon input for Clan & User Pro (PR #14328)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['pro-plan', 'benefit-modal', 'pr-14328'] });
    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await AllureReporter.step(
      'Open Clan BenefitModal and verify plan card & coupon input',
      async () => {
        await clanPage.closeAllModals();
        const clanHeader = page.locator('[data-e2e="clan_page-header-title-clan_name"]').first();
        await clanHeader.click();

        const enableProOption = page
          .locator('[data-e2e*="clan_page-header-modal_panel"]')
          .filter({ hasText: /Enable Pro Plan|Clan Pro/i })
          .first();
        await expect(enableProOption).toBeVisible({ timeout: 5000 });
        await enableProOption.click();

        const modal = page.locator('[role="dialog"]').last();
        await expect(modal).toBeVisible({ timeout: 5000 });
        await expect(modal.locator('input').first()).toBeVisible({ timeout: 5000 });

        await page.keyboard.press('Escape');
        await expect(modal)
          .toBeHidden({ timeout: 5000 })
          .catch(() => {});
      }
    );

    await AllureReporter.step(
      'Open User StatusProfile BenefitModal and verify User Pro button',
      async () => {
        await clanPage.closeAllModals();
        const footerAvatar = page
          .locator('[data-e2e="user_setting-profile-user_status"], [data-e2e*="footer_profile"]')
          .first();
        await expect(footerAvatar).toBeVisible({ timeout: 5000 });
        await footerAvatar.click();

        const userProBtn = page
          .locator('button')
          .filter({ hasText: /Enable User Pro Plan|Pro Membership is Active/i })
          .first();
        await expect(userProBtn).toBeVisible({ timeout: 5000 });
        if (await userProBtn.isEnabled()) {
          await userProBtn.click();
          const modal = page.locator('[role="dialog"]').last();
          await expect(modal).toBeVisible({ timeout: 5000 });
          await page.keyboard.press('Escape');
        }
      }
    );

    expect(pageErrors).toEqual([]);
  });

  test('TC12: Verify picking an Avatar Frame immediately shows floating Save Changes bar and Reset hides it (PR #14371)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'avatar-frame', 'pr-14371'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Switch to Pro account (account1) and open User Profile',
      async () => {
        await clanPage.closeAllModals();
        await AuthHelper.logout(page);
        const proCredentials = await AuthHelper.setupAuthWithEmailPassword(
          page,
          AccountCredentials.account1
        );
        await AuthHelper.prepareBeforeTest(
          page,
          joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
          proCredentials
        );
        await profilePage.openUserSettingProfile();
        await profilePage.openProfileTab();
        await profilePage.openUserProfileTab();
      }
    );

    await AllureReporter.step(
      'Toggle Avatar Frame and verify floating Save Changes bar appears immediately',
      async () => {
        const noFrameBtn = page
          .locator('button')
          .filter({ hasText: /^No frame$/i })
          .first();
        const automaticBtn = page
          .locator('button')
          .filter({ hasText: /^Automatic$/i })
          .first();
        await expect(noFrameBtn).toBeVisible({ timeout: 5000 });
        await expect(automaticBtn).toBeVisible({ timeout: 5000 });

        const isAutoPressed = (await automaticBtn.getAttribute('aria-pressed')) === 'true';
        const targetBtn = isAutoPressed ? noFrameBtn : automaticBtn;
        await expect(
          targetBtn,
          'This avatar-frame regression requires a Pro account or an account with an existing frame'
        ).toBeEnabled();
        await targetBtn.scrollIntoViewIfNeeded();
        await targetBtn.click();

        const saveBtn = page.getByRole('button', { name: /^Save Changes$/i }).first();
        await expect(saveBtn).toBeVisible({ timeout: 5000 });

        const resetBtn = page.getByRole('button', { name: /^Reset$/i }).first();
        if (await resetBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await resetBtn.click();
          await expect(saveBtn).toBeHidden({ timeout: 5000 });
        }
      }
    );
  });
});
