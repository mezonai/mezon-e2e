import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Markdown Table Rendering', () => {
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

  test('TC01: Verify Markdown table renders headers and rows in channel message', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-message', 'markdown', 'table'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const cellName = `Alice-${unique}`;
    const markdownTable = `| Name | Role |\n| --- | --- |\n| ${cellName} | Admin |`;

    await AllureReporter.step('Send Markdown table message in channel', async () => {
      const input = await messageHelper.findMessageInput();
      await input.click();
      await input.fill(markdownTable);
      await page.keyboard.press('Enter');
    });

    await AllureReporter.step('Verify rendered Markdown table and cell contents', async () => {
      const messageItem = page
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: cellName })
        .last();
      await expect(messageItem).toBeVisible({ timeout: 10000 });
      await expect(messageItem.locator('table')).toBeVisible({ timeout: 5000 });
      await expect(messageItem.locator('th').filter({ hasText: 'Name' })).toBeVisible();
      await expect(messageItem.locator('th').filter({ hasText: 'Role' })).toBeVisible();
      await expect(messageItem.locator('td').filter({ hasText: cellName })).toBeVisible();
      await expect(messageItem.locator('td').filter({ hasText: 'Admin' })).toBeVisible();
    });
  });

  test('TC02: Verify copying a Markdown table message preserves table text in clipboard', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-message', 'markdown', 'table', 'copy'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const cellName = `Bob-${unique}`;
    const markdownTable = `| User | Status |\n| --- | --- |\n| ${cellName} | Active |`;

    await AllureReporter.step('Send Markdown table message', async () => {
      const input = await messageHelper.findMessageInput();
      await input.click();
      await input.fill(markdownTable);
      await page.keyboard.press('Enter');
    });

    await AllureReporter.step('Copy message via context menu and verify clipboard', async () => {
      const messageItem = page
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: cellName })
        .last();
      await expect(messageItem).toBeVisible({ timeout: 10000 });

      const copyBtn = page
        .locator(
          '[role="menuitem"], .contexify_item, [data-e2e="chat-message_action_modal-button-base"]'
        )
        .filter({ hasText: /^Copy Text$/i })
        .first();
      await expect(async () => {
        await page.keyboard.press('Escape').catch(() => {});
        await messageItem.click({ button: 'right' });
        await expect(copyBtn).toBeVisible({ timeout: 2000 });
      }).toPass({ timeout: 12000, intervals: [500, 1000] });
      await copyBtn.click();
      await page.keyboard.press('Escape').catch(() => {});

      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied).toContain(cellName);
      expect(copied).toContain('Active');
    });
  });

  test('TC03: Verify multi-row and multi-column Markdown table renders all rows and columns', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'markdown', 'table'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const row1 = `Row1-${unique}`;
    const row2 = `Row2-${unique}`;
    const row3 = `Row3-${unique}`;
    const markdownTable = [
      '| ID | Name | Status |',
      '| --- | --- | --- |',
      `| 1 | ${row1} | Pass |`,
      `| 2 | ${row2} | Fail |`,
      `| 3 | ${row3} | Skip |`,
    ].join('\n');

    await AllureReporter.step('Send 3x3 Markdown table message', async () => {
      const input = await messageHelper.findMessageInput();
      await input.click();
      await input.fill(markdownTable);
      await page.keyboard.press('Enter');
    });

    await AllureReporter.step('Verify all headers and 3 data rows render', async () => {
      const messageItem = page
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: row1 })
        .last();
      await expect(messageItem).toBeVisible({ timeout: 10000 });
      await expect(messageItem.locator('table')).toBeVisible({ timeout: 5000 });
      await expect(messageItem.locator('th')).toHaveCount(3);
      await expect(messageItem.locator('td').filter({ hasText: row1 })).toBeVisible();
      await expect(messageItem.locator('td').filter({ hasText: row2 })).toBeVisible();
      await expect(messageItem.locator('td').filter({ hasText: row3 })).toBeVisible();
    });
  });

  test('TC04: Verify Markdown table mixed with regular text renders both paragraph and table', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'markdown', 'table'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const summaryText = `Report-${unique}`;
    const mixedContent = `${summaryText}\n\n| Metric | Value |\n| --- | --- |\n| Total | 42 |`;

    await AllureReporter.step('Send mixed text and Markdown table message', async () => {
      const input = await messageHelper.findMessageInput();
      await input.click();
      await input.fill(mixedContent);
      await page.keyboard.press('Enter');
    });

    await AllureReporter.step('Verify both summary text and table render in message', async () => {
      const messageItem = page
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: summaryText })
        .last();
      await expect(messageItem).toBeVisible({ timeout: 10000 });
      await expect(messageItem).toContainText(summaryText);
      await expect(messageItem.locator('table')).toBeVisible({ timeout: 5000 });
      await expect(messageItem.locator('td').filter({ hasText: '42' })).toBeVisible();
    });
  });

  test('TC05: Verify Markdown table with bold and inline code formatting renders properly (PR #14258)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'markdown', 'table', 'formatting'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const keyLabel = `Key-${unique}`;
    const formattedTable = `| Setting | Value |\n| --- | --- |\n| **${keyLabel}** | \`enabled\` |`;

    await AllureReporter.step('Send Markdown table with bold and code cells', async () => {
      const input = await messageHelper.findMessageInput();
      await input.click();
      await input.fill(formattedTable);
      await page.keyboard.press('Enter');
    });

    await AllureReporter.step(
      'Verify formatted table cells render strong/code elements',
      async () => {
        const messageItem = page
          .locator('[data-e2e="message-item"]')
          .filter({ hasText: keyLabel })
          .last();
        await expect(messageItem).toBeVisible({ timeout: 10000 });
        await expect(messageItem.locator('table')).toBeVisible({ timeout: 5000 });
        await expect(messageItem.locator('td').filter({ hasText: keyLabel })).toBeVisible();
        await expect(messageItem.locator('td code').filter({ hasText: 'enabled' })).toBeVisible();
      }
    );
  });

  test('TC06: Verify Markdown table renders inside a Direct Message conversation (PR #14258)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'markdown', 'table'] });

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS), {
      waitUntil: 'domcontentloaded',
    });

    const firstDm = page
      .locator(
        '[data-e2e="chat-direct_message-chat_item-username"], [data-e2e="chat-direct_message-chat_item-group_name"]'
      )
      .first();
    if (await firstDm.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstDm.click();
    } else {
      const firstFriend = page
        .locator('[data-e2e="chat-direct_message-friend_list-all_friend"]')
        .first();
      if (!(await firstFriend.isVisible({ timeout: 5000 }).catch(() => false))) {
        test.skip(true, 'No existing DM conversation or friend available for account2');
        return;
      }
      await firstFriend.click();
    }
    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const dmCell = `DMItem-${unique}`;
    const dmTable = `| Item | Status |\n| --- | --- |\n| ${dmCell} | OK |`;

    await AllureReporter.step('Send Markdown table in DM and verify rendering', async () => {
      const input = await messageHelper.findMessageInput();
      await input.click();
      await input.fill(dmTable);
      await page.keyboard.press('Enter');

      const messageItem = page
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: dmCell })
        .last();
      await expect(messageItem).toBeVisible({ timeout: 10000 });
      await expect(messageItem.locator('table')).toBeVisible({ timeout: 5000 });
      await expect(messageItem.locator('td').filter({ hasText: dmCell })).toBeVisible();
    });
  });

  test('TC07: Verify Markdown table with column alignment markers renders cleanly (PR #14258)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'markdown', 'table', 'alignment'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const alignVal = `Align-${unique}`;
    const alignedTable = `| Left | Center | Right |\n| :--- | :---: | ---: |\n| ${alignVal} | mid | 99 |`;

    await AllureReporter.step(
      'Send aligned Markdown table and verify thead/tbody render',
      async () => {
        const input = await messageHelper.findMessageInput();
        await input.click();
        await input.fill(alignedTable);
        await page.keyboard.press('Enter');

        const messageItem = page
          .locator('[data-e2e="message-item"]')
          .filter({ hasText: alignVal })
          .last();
        await expect(messageItem).toBeVisible({ timeout: 10000 });
        await expect(messageItem.locator('table thead')).toBeVisible({ timeout: 5000 });
        await expect(messageItem.locator('table tbody')).toBeVisible();
        await expect(messageItem.locator('td').filter({ hasText: '99' })).toBeVisible();
      }
    );
  });

  test('TC08: Verify sending a follow-up message after a Markdown table keeps table intact (PR #14258)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'markdown', 'table', 'followup'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = Date.now().toString(36).slice(-4);
    const rowTag = `Row-${unique}`;
    const followUp = `FollowUp-${unique}`;
    const tableMsg = `| ColA | ColB |\n| --- | --- |\n| ${rowTag} | OK |`;

    await AllureReporter.step('Send Markdown table followed by plain text message', async () => {
      const input = await messageHelper.findMessageInput();
      await input.click();
      await input.fill(tableMsg);
      await page.keyboard.press('Enter');

      await input.fill(followUp);
      await page.keyboard.press('Enter');
    });

    await AllureReporter.step(
      'Verify both table message and follow-up message are visible',
      async () => {
        const tableItem = page
          .locator('[data-e2e="message-item"]')
          .filter({ hasText: rowTag })
          .last();
        await expect(tableItem.locator('table')).toBeVisible({ timeout: 10000 });

        const followItem = page
          .locator('[data-e2e="message-item"]')
          .filter({ hasText: followUp })
          .last();
        await expect(followItem).toBeVisible({ timeout: 10000 });
      }
    );
  });
});
