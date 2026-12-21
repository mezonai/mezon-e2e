import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('User Profile - Wallet Format & Send Token Boundary Inputs (PRF-04)', () => {
  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account6
    );
    await AuthHelper.prepareBeforeTest(
      page,
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL as string, ROUTES.DIRECT_FRIENDS),
      credentials
    );
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Verify FooterProfile token balance renders valid numeric format without NaN (PRF-04)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-profile', 'wallet', 'send-token', 'prf-04'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    const profilePage = new ProfilePage(page);
    await profilePage.openFooterProfileModal();

    const footerModal = page.locator('.bg-outside-footer').first();
    await expect(footerModal).toBeVisible({ timeout: 5000 });
    const modalText = await footerModal.innerText();
    expect(modalText).not.toContain('NaN');
    expect(modalText).not.toContain('undefined');

    await page.keyboard.press('Escape');
    expect(pageErrors).toEqual([]);
  });
});
