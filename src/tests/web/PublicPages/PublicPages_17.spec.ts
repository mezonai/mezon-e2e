import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Public / Mobile - Non-Channel Open-App Guard (PR #14381)', () => {
  test('TC01: Verify mobile viewport on Friends route does not hijack with channel deep-link banner (PR #14381)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['mobile', 'open-app-banner', 'friends', 'pr-14381'] });

    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
    await page.setViewportSize({ width: 390, height: 844 });
    await AuthHelper.prepareBeforeTest(page, friendsUrl, credentials);

    await expect(
      page
        .locator('[data-e2e="friend_page-tab"], [data-e2e="user_setting-profile-button_setting"]')
        .first()
    ).toBeVisible({ timeout: 20000 });

    const noOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 4
    );
    expect(noOverflow).toBe(true);
    expect(page.url()).toContain('/chat/direct/friends');

    await AuthHelper.logout(page).catch(() => {});
  });
});
