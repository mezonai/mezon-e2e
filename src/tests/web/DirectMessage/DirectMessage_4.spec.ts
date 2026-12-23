import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import MessageSelector from '@/data/selectors/MessageSelector';
import { MessagePage } from '@/pages/MessagePage';
import { ROUTES } from '@/selectors';
import { MezonCredentials } from '@/types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails } from '@/utils/dualTestHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect, test } from '@playwright/test';

test.describe('Direct Messages - Search Modal Focus', () => {
  const credentials: MezonCredentials = AccountCredentials.account3;

  test.beforeEach(async ({ page }) => {
    await AllureReporter.addWorkItemLinks({
      parrent_issue: '63370',
    });

    const _credentials = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(
      page,
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
      _credentials
    );
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('Verify Input is not focused on Search modal when standing at Direct Message', async ({
    page,
  }) => {
    await AllureReporter.addWorkItemLinks({
      tms: '66038',
    });
    await AllureReporter.addDescription(`
      **Test Objective:** Verify Input is not focused on Search modal when standing at Direct Message
      **Test Steps:**
      1. Send friend request and create a DM
      2. Click on DM chat input to track it
      3. Press Ctrl + K to open search modal
      4. Enter text in search modal
      5. Verify only search modal input is filled, DM chat input is not filled
    `);

    await AllureReporter.addLabels({
      tag: ['direct-message', 'search-modal', 'input'],
    });

    const messagePage = new MessagePage(page);
    const messageHelpers = new MessageTestHelpers(page);
    const messageSelector = new MessageSelector(page);
    const account = AccountCredentials['account4'];
    const [userNameB] = getUsernamesFromEmails([account.email]);
    const searchModalText = 'testing search modal input';

    await AllureReporter.step('Add friend with a user and create dm', async () => {
      await messagePage.openSearchModalbyPressCtrlK();
      await messageHelpers.openDMByNameOnsearchModal(userNameB);
    });

    await AllureReporter.step('Track DM input and open search modal', async () => {
      await messageSelector.messageInput.click();
      await messagePage.openSearchModalbyPressCtrlK();
    });

    await AllureReporter.step('Fill text in search modal', async () => {
      await messageSelector.searchInput.click();
      await page.keyboard.type(searchModalText);
    });

    await AllureReporter.step('Verify only search modal input has text', async () => {
      const searchInputText = await messageSelector.searchInput.inputValue();
      expect(searchInputText).toContain(searchModalText);

      const dmInputText = await messageSelector.messageInput.innerText();
      expect(dmInputText).not.toContain(searchModalText);
    });

    await AllureReporter.step('Close search modal', async () => {
      await messagePage.closeSearchModal();
    });
  });

  test('TC02: Verify Ctrl+K search deduplicates self-DM in results (PR #14460)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['direct-message', 'search-modal', 'pr-14460'],
    });

    const messagePage = new MessagePage(page);
    const messageSelector = new MessageSelector(page);
    const [selfUsername] = getUsernamesFromEmails([credentials.email]);

    await AllureReporter.step('Open search modal and search own username', async () => {
      await messagePage.openSearchModalbyPressCtrlK();
      await expect(messageSelector.searchInput).toBeVisible({ timeout: 5000 });
      await messageSelector.searchInput.fill(selfUsername);
      await page.waitForTimeout(1000);
    });

    await AllureReporter.step('Verify self-DM is not duplicated in search results', async () => {
      const matchingSelfItems = messageSelector.searchModal.locator(
        generateE2eSelector('suggest_item'),
        { hasText: selfUsername }
      );
      expect(await matchingSelfItems.count()).toBeLessThanOrEqual(1);
      await messagePage.closeSearchModal();
    });
  });
});
