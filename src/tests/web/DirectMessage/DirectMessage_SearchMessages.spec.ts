import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect, test } from '@playwright/test';

test.describe('Direct Message - Search Messages in DM Header', () => {
  const [friendUsername] = getUsernamesFromEmails([AccountCredentials.account5.email]);

  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: AllureConfig.SubSuites.DIRECT_MESSAGING,
      story: 'DM Message Search',
      severity: AllureConfig.Severity.NORMAL,
    });
  });

  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account6
    );
    await AuthHelper.prepareBeforeTest(
      page,
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
      credentials
    );
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Open DM conversation, send message, and search it via DM header Search bar', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'search-message'] });
    const friendPage = new FriendPage(page);
    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-6);
    const keyword = `DMFind${unique}`;
    const dmMessage = `DM search check ${keyword}`;

    await AllureReporter.step('Open DM conversation and send searchable message', async () => {
      const existingDmItem = page
        .locator('div[class*="cursor-pointer"]')
        .filter({ hasText: friendUsername })
        .first();
      if (await existingDmItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await existingDmItem.click();
      } else {
        await friendPage.createDM(friendUsername);
      }

      await expect(page.getByText(/Write your thoughts here/i).first()).toBeVisible({
        timeout: 10000,
      });

      await messageHelper.sendTextMessage(dmMessage);
      await expect(page.getByText(dmMessage).first()).toBeVisible({ timeout: 10000 });
    });

    await AllureReporter.step('Search message via DM header Search bar', async () => {
      const searchInput = page.getByPlaceholder('Search').first();
      await expect(searchInput).toBeVisible({ timeout: 5000 });
      await searchInput.click();

      await expect(page.getByText(/SEARCH OPTIONS/i).first()).toBeVisible({ timeout: 5000 });

      await searchInput.fill(keyword);
      await searchInput.press('Enter');

      await expect(page.getByText(/Search Results|Results/i).first()).toBeVisible({
        timeout: 10000,
      });
      await expect(page.getByText(dmMessage).last()).toBeVisible({ timeout: 10000 });
    });
  });
});
