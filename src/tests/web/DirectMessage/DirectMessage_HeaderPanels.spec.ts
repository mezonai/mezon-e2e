import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Direct Message - Header Panels (User Profile, Gallery, Files & Add Friends)', () => {
  const [friendUsername] = getUsernamesFromEmails([AccountCredentials.account5.email]);

  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: AllureConfig.SubSuites.DIRECT_MESSAGING,
      story: 'DM Header Panels',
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

  test('TC01: Toggle DM User Profile sidebar, open Gallery, Files, and Add friends to DM modals', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'header-panels'] });
    const friendPage = new FriendPage(page);

    await AllureReporter.step('Open DM conversation with friend', async () => {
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
    });

    await AllureReporter.step('Toggle DM User Profile right panel', async () => {
      const userProfileBtn = page.locator(
        '[data-e2e="chat-direct_message-header-right_container-user_profile"]'
      );
      await expect(userProfileBtn).toBeVisible({ timeout: 10000 });
      await userProfileBtn.click();

      await expect(page.getByText(/Member Since|Mezon Member Since/i).first()).toBeVisible({
        timeout: 5000,
      });
      await userProfileBtn.click();
    });

    await AllureReporter.step('Open Gallery modal and switch tabs', async () => {
      const galleryBtn = page
        .locator('button[title="Gallery"], button[aria-label="Gallery"]')
        .first();
      await expect(galleryBtn).toBeVisible({ timeout: 5000 });
      await galleryBtn.click();

      await expect(page.getByRole('button', { name: /^Images$/i }).first()).toBeVisible({
        timeout: 5000,
      });
      await page
        .getByRole('button', { name: /^Videos$/i })
        .first()
        .click();
      await page.keyboard.press('Escape');
    });

    await AllureReporter.step('Open Files modal and close', async () => {
      const filesBtn = page.locator('button[title="Files"], button[aria-label="Files"]').first();
      await expect(filesBtn).toBeVisible({ timeout: 5000 });
      await filesBtn.click();

      await expect(page.getByText(/Files/i).last()).toBeVisible({ timeout: 5000 });
      await page.keyboard.press('Escape');
    });

    await AllureReporter.step('Open Add friends to DM modal and close', async () => {
      const addFriendsBtn = page
        .locator('button[title*="Add friends" i], [title*="Add Friends" i]')
        .first();
      await expect(addFriendsBtn).toBeVisible({ timeout: 5000 });
      await addFriendsBtn.click();

      await expect(page.getByPlaceholder(/Type the username/i).first()).toBeVisible({
        timeout: 5000,
      });
      await page.keyboard.press('Escape');
    });
  });
});
