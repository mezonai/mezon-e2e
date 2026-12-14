import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { AuthHelper } from '@/utils/authHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel composer - Paste as plain text', () => {
  const credentials = AccountCredentials.accountKien10;
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('pastes clipboard text without rich formatting from the composer context menu', async ({
    page,
  }) => {
    await page.evaluate(async () => {
      const item = new ClipboardItem({
        'text/html': new Blob(
          [
            '<p><strong>PlainPasteMarker</strong> <a href="https://example.com">linked text</a></p>',
          ],
          {
            type: 'text/html',
          }
        ),
        'text/plain': new Blob(['PlainPasteMarker linked text'], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
    });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.click({ button: 'right' });

    const pasteAsPlainText = page.getByRole('button', { name: /Paste as plain text/i });
    await expect(pasteAsPlainText).toBeVisible({ timeout: 5000 });
    await pasteAsPlainText.click();

    await expect(composer).toContainText('PlainPasteMarker linked text');
    await expect(composer.locator('strong, a')).toHaveCount(0);

    await page.keyboard.press('Enter');
    const message = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: 'PlainPasteMarker' })
      .last();
    await expect(message).toBeVisible({ timeout: 10000 });
    await expect(message).toContainText('PlainPasteMarker linked text');
    await expect(message.locator('strong, a')).toHaveCount(0);
  });
});
