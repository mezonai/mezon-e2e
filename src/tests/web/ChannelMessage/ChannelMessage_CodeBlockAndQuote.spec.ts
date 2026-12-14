import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Code Block, Blockquote & Inline Markdown Rendering', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account3;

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
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page).catch(() => {});
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('TC01: Verify triple-backtick code block renders pre/code element cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['markdown', 'code-block'] });

    const messageHelper = new MessageTestHelpers(page);
    const marker = `code_${Date.now().toString(36)}`;
    await messageHelper.sendTextMessage(`\`\`\`js\nconst ${marker} = 42;\n\`\`\``);

    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: marker })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });
    await expect(msgItem.locator('pre, code').first()).toBeVisible({ timeout: 5000 });
  });

  test('TC02: Verify blockquote markdown renders quote content cleanly', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['markdown', 'blockquote'] });

    const messageHelper = new MessageTestHelpers(page);
    const quoteText = `quote_line_${Date.now().toString(36)}`;
    await messageHelper.sendTextMessage(`> ${quoteText}`);

    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: quoteText })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });
    await expect(msgItem).toContainText(quoteText);
  });

  test('TC03: Verify inline code and bold/italic markdown render formatted text', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['markdown', 'inline-formatting'] });

    const messageHelper = new MessageTestHelpers(page);
    const suffix = Date.now().toString(36);
    await messageHelper.sendTextMessage(`**bold_${suffix}** and \`inline_${suffix}\``);

    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: `bold_${suffix}` })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });
    await expect(msgItem.locator('strong, b').first()).toContainText(`bold_${suffix}`);
    await expect(msgItem.locator('code').first()).toContainText(`inline_${suffix}`);
  });
});
