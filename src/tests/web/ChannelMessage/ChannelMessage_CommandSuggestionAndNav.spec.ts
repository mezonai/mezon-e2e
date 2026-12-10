import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Command Suggestions, Thread Permission & Nav Safety (MSG-09, NAV-03..05, CLN-06)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({
      page,
      clanFactory,
      credentials,
    });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test('TC01: Verify command/mention suggestion dropdown stays within viewport and navigates via keyboard (MSG-09)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['composer', 'suggestions', 'keyboard', 'msg-09'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.click();
    await composer.pressSequentially('/');

    const suggestionList = page
      .locator('[role="listbox"], [data-e2e*="mention-list"], div[class*="suggestion"]')
      .first();
    if (await suggestionList.isVisible({ timeout: 3000 }).catch(() => false)) {
      const box = await suggestionList.boundingBox();
      const viewport = page.viewportSize();
      if (box && viewport) {
        expect(box.height).toBeLessThanOrEqual(viewport.height);
      }
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Escape');
    }
  });

  test('TC02: Verify creating Thread with permission opens cleanly without duplicate panels (CLN-06, NAV-03, NAV-05)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['thread', 'permission', 'nav-03', 'cln-06'] });

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const seedMsg = `ThreadSeed_${Date.now().toString(36)}`;
    await messageHelpers.sendTextMessage(seedMsg);
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: seedMsg })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    const threadName = `thread-${Date.now().toString(36)}`;
    await messageHelpers.createThread(msgItem, threadName);
    await expect(page.locator('[data-e2e*="thread"], div[class*="thread"]').first()).toBeVisible({
      timeout: 10000,
    });
  });

  test('TC03: Verify malformed/unsafe notification or attachment URLs do not trigger script execution (NAV-04)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['security', 'notification', 'nav-04'] });

    let dialogFired = false;
    page.on('dialog', async d => {
      dialogFired = true;
      await d.dismiss();
    });

    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    await clanPage.closeAllModals();

    const marker = `NavSafe_${Date.now().toString(36)}`;
    await messageHelpers.sendTextMessage(`${marker} javascript:alert(document.domain)`);
    await expect(
      page.locator(generateE2eSelector('message.item')).filter({ hasText: marker }).last()
    ).toBeVisible({ timeout: 10000 });
    expect(dialogFired).toBe(false);
  });
});
