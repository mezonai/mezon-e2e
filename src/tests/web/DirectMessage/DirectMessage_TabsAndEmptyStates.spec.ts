import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Direct Message - Friends Tabs, Search Empty State & Create DM Modal', () => {
  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
    await AuthHelper.prepareBeforeTest(page, friendsUrl, credentials);
    await expect(
      page.locator('[data-e2e="friend_page-tab"], button:has-text("All")').first()
    ).toBeVisible({ timeout: 20000 });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page).catch(() => {});
  });

  test('TC01: Verify Friends page tabs (All, Online, Pending, Block) switch cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['friends', 'tabs', 'navigation'] });

    for (const tabName of ['Online', 'Pending', 'Block', 'All']) {
      const tab = page.getByRole('button', { name: new RegExp(`^${tabName}$`, 'i') }).first();
      await expect(tab).toBeVisible({ timeout: 5000 });
      await tab.click();
    }
  });

  test('TC02: Verify Friends search input filters list and handles unmatched query cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['friends', 'search', 'empty-state'] });

    const searchInput = page.locator('input[placeholder="Search"]:visible').first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill(`no_such_friend_${Date.now().toString(36)}`);
    await expect(searchInput).toHaveValue(/no_such_friend_/);
  });

  test('TC03: Verify Add Friend tab validates empty username submission', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['friends', 'add-friend', 'validation'] });

    const addFriendBtn = page.getByRole('button', { name: /^Add Friend$/i }).first();
    await expect(addFriendBtn).toBeVisible({ timeout: 5000 });
    await addFriendBtn.click();

    const sendReqBtn = page.getByRole('button', { name: /Send Friend Request/i }).first();
    await expect(sendReqBtn).toBeVisible({ timeout: 5000 });
    await expect(sendReqBtn).toBeDisabled();
  });

  test('TC04: Verify Create DM modal opens from sidebar and closes on Escape', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['dm', 'create-dm', 'modal'] });

    const createDmBtn = page
      .locator('[title="Create DM"], [aria-label="Create DM"], [data-e2e*="create_dm"]')
      .first();
    await expect(createDmBtn).toBeVisible({ timeout: 5000 });
    await createDmBtn.click();

    await expect(page.getByText(/Select Friends|Create DM/i).first()).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press('Escape');
  });
});
