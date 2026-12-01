import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import { getUsernamesFromEmails } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Clan Management - Members Safety Page (/member-safety)', () => {
  const clanFactory = new ClanFactory();
  const [ownerUsername] = getUsernamesFromEmails([AccountCredentials.account8.email]);

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'MemOverview',
        suiteName: 'Clan Members Overview',
      }),
      page
    );
    clanFactory.setClanUrl(
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, splitDomainAndPath(clanFactory.getClanUrl()).path)
    );
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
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

  test('TC01: Navigate to Members page, verify owner entry, and filter members by search', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-management', 'member-safety', 'search'] });
    const unique = Date.now().toString(36).slice(-6);

    await AllureReporter.step('Open Members page from clan sidebar', async () => {
      const membersLink = page.locator('a[href*="/member-safety"]').first();
      await expect(membersLink).toBeVisible({ timeout: 5000 });
      await membersLink.click();

      await page.waitForURL(url => url.pathname.includes('/member-safety'), { timeout: 10000 });
    });

    await AllureReporter.step('Verify owner row and test member search filter', async () => {
      const searchInput = page.getByPlaceholder(/Search by clannick/i);
      await expect(searchInput).toBeVisible({ timeout: 5000 });

      const ownerRowImg = page.locator(`img[alt="${ownerUsername}"]`).first();
      await expect(ownerRowImg).toBeVisible({ timeout: 10000 });
      await expect(page.getByText(/members of 1/i)).toBeVisible({ timeout: 5000 });

      await searchInput.fill(`nonexistent-${unique}`);
      await expect(ownerRowImg).toBeHidden({ timeout: 5000 });
      await expect(page.getByText(/members of 0/i)).toBeVisible({ timeout: 5000 });

      await searchInput.fill('');
      await expect(ownerRowImg).toBeVisible({ timeout: 5000 });
      await expect(page.getByText(/members of 1/i)).toBeVisible({ timeout: 5000 });
    });
  });
});
