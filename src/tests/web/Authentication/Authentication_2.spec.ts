import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Authentication - Stored Session Validation (PR #14481)', () => {
  test('TC01: Redirects to login page when stored session in localStorage has no session_id (MEZON-1418)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['authentication', 'session', 'login', 'pr-14481'],
    });

    const credentials = AccountCredentials.account2;
    const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, friendsUrl, auth);

    await AllureReporter.step('Remove session_id from persist:auth in localStorage', async () => {
      const mutated = await page.evaluate(() => {
        const raw = localStorage.getItem('persist:auth');
        if (!raw) return false;
        const outer = JSON.parse(raw);
        if (!outer?.session) return false;
        const sessionObj = JSON.parse(outer.session);
        delete sessionObj.session_id;
        delete sessionObj.id;
        outer.session = JSON.stringify(sessionObj);
        localStorage.setItem('persist:auth', JSON.stringify(outer));
        return true;
      });
      expect(mutated).toBe(true);
    });

    await AllureReporter.step('Reload page and verify redirect to login screen', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/(login|authentication\/login)/i, { timeout: 20000 });
    });
  });
});
