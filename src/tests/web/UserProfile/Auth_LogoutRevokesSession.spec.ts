import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Auth - Logout Revokes Server Session (PR #14333)', () => {
  test('TC01: Verify UI logout clears session and prevents auto-restore on reload (PR #14333)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['auth', 'logout', 'session-revoke', 'pr-14333'] });

    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
    await AuthHelper.prepareBeforeTest(page, friendsUrl, credentials);

    // Wait for authenticated app to finish bootstrapping before triggering UI logout
    await expect(
      page.locator('[data-e2e="user_setting-profile-button_setting"]').first()
    ).toBeVisible({ timeout: 30000 });

    // Capture auth token before logout
    const authBefore = await page.evaluate(() => localStorage.getItem('persist:auth'));
    expect(authBefore).toBeTruthy();

    // Perform UI logout (triggers server session revocation)
    const settingBtn = page.locator('[data-e2e="user_setting-profile-button_setting"]').first();
    await settingBtn.click();

    const logoutTab = page
      .locator('[data-e2e="user_setting-logout"]')
      .or(page.getByText(/^Log Out$/i))
      .first();
    await logoutTab.scrollIntoViewIfNeeded();
    await expect(logoutTab).toBeVisible({ timeout: 10000 });
    await logoutTab.click();

    const confirmLogoutBtn = page
      .locator('[role="dialog"] button, [data-e2e="button-base"]')
      .filter({ hasText: /^Log Out$/i })
      .last();
    await expect(confirmLogoutBtn).toBeVisible({ timeout: 10000 });
    await confirmLogoutBtn.click();

    await expect(settingBtn).toBeHidden({ timeout: 15000 });

    // Verify local auth state is cleared (poll briefly for redux-persist flush)
    await expect
      .poll(
        async () => {
          try {
            return await page.evaluate(() => {
              const raw = localStorage.getItem('persist:auth');
              if (!raw) return false;
              try {
                const parsed = JSON.parse(raw);
                return parsed?.isLogin === 'true' || parsed?.isLogin === true;
              } catch {
                return false;
              }
            });
          } catch {
            // Navigation in progress during logout redirect; retry on next poll
            return true;
          }
        },
        { timeout: 10000 }
      )
      .toBe(false);

    // Revisit protected route -> authenticated UI must not auto-restore
    await page.goto(friendsUrl, { waitUntil: 'domcontentloaded' });
    await expect(settingBtn).toBeHidden({ timeout: 10000 });
  });
});
