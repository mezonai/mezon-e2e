import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanSettingsPage } from '@/pages/ClanSettingsPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Community Vanity URL Length Limit', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;
  let clanSettingsPage: ClanSettingsPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'VanityLimit',
        suiteName: 'Clan Community Vanity Limit',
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
    clanSettingsPage = new ClanSettingsPage(page);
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

  test('TC01: Verify Community Vanity URL input enforces 32-character limit and displays 32/32 counter', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'community', 'vanity-url'] });

    await AllureReporter.step('Open Enable Community modal in Clan Settings', async () => {
      await clanPage.closeAllModals();
      await clanPage.openClanSettings();
      await clanSettingsPage.openCommunityTab();
      await clanSettingsPage.openEnableCommunityModal();
    });

    await AllureReporter.step(
      'Enter more than 32 characters in Vanity URL and verify truncation to 32 chars',
      async () => {
        const vanityInput = page
          .locator(
            '[data-e2e="clan_page-settings-community-vanity_url"], input[placeholder*="vanity" i], input[maxlength="32"]'
          )
          .last();
        await expect(vanityInput).toBeVisible({ timeout: 5000 });
        await expect(vanityInput).toHaveAttribute('maxlength', '32');

        const overLimit = 'abcdefghijklmnopqrstuvwxyz1234567890abcd';
        await vanityInput.fill(overLimit);
        const actualValue = await vanityInput.inputValue();
        expect(actualValue.length).toBe(32);
        await expect(page.getByText('32/32').first()).toBeVisible({ timeout: 5000 });
      }
    );

    await AllureReporter.step('Close modal and Clan Settings', async () => {
      await clanSettingsPage.closeEnableCommunityModal();
      await clanPage.closeSettingsClan();
    });
  });
});
