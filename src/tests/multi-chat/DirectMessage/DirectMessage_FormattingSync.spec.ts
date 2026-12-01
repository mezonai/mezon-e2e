import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { expect, test } from '@/fixtures/dual.fixture';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Direct Message - Realtime Formatting & Content Sync', () => {
  const accountA = AccountCredentials['account2-1'];
  const accountB = AccountCredentials['account2-2'];
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ dual }) => {
    await setupDualUsersSequentially(dual, accountA, accountB, directFriendsUrl);
  });

  test.afterEach(async ({ dual }) => {
    await dual.parallel({
      A: async page => {
        await AuthHelper.logout(page);
      },
      B: async page => {
        await AuthHelper.logout(page);
      },
    });
  });

  test('TC01: User A sends code block, inline markdown, link, Unicode emoji, multiline, and long message in DM and User B receives all in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that fenced code blocks, inline markdown, HTTPS links, Unicode/emoji text, Shift+Enter multiline messages, and long (~500-char) payloads sync accurately in realtime in a 1-1 DM.
    `);

    await AllureReporter.addLabels({
      tag: ['direct-message', 'formatting', 'markdown', 'unicode', 'realtime-sync', 'multi-user'],
    });

    const unique = Date.now().toString(36).slice(-6);

    await AllureReporter.step('Ensure mutual friends and open DM', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
      await Promise.all([friendPageA.createDM(userNameB), friendPageB.createDM(userNameA)]);
    });

    await AllureReporter.step('Sync fenced code block in DM', async () => {
      const codeSnippet = `const dmSync_${unique} = 42;`;
      await messageHelperA.sendTextMessage(`\`\`\`ts\n${codeSnippet}\n\`\`\``);
      await expect(pageB.getByText(codeSnippet).last()).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step('Sync inline markdown in DM', async () => {
      const boldWord = `dmBold_${unique}`;
      const italicWord = `dmItalic_${unique}`;
      const codeWord = `dmCode_${unique}`;
      await messageHelperA.sendTextMessage(`**${boldWord}** *${italicWord}* \`${codeWord}\``);
      await expect(pageB.getByText(boldWord).last()).toBeVisible({ timeout: 15000 });
      await expect(pageB.getByText(italicWord).last()).toBeVisible({ timeout: 15000 });
      await expect(pageB.getByText(codeWord).last()).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step('Sync clickable HTTPS URL in DM', async () => {
      const urlText = `https://mezon.ai/?dmref=${unique}`;
      await messageHelperA.sendTextMessage(`DM link ${unique} ${urlText}`);
      await expect(pageB.locator(`a[href*="mezon.ai/?dmref=${unique}"]`).last()).toBeVisible({
        timeout: 15000,
      });
    });

    await AllureReporter.step('Sync Unicode emoji and multi-script UTF-8 text in DM', async () => {
      const unicodeMsg = `🎉✨ DM Tiếng Việt 日本語 ${unique}`;
      await messageHelperA.sendTextMessage(unicodeMsg);
      await expect(pageB.getByText(unicodeMsg).last()).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step('Sync multiline message via Shift+Enter in DM', async () => {
      const line1 = `DM line1 ${unique}`;
      const line2 = `DM line2 ${unique}`;
      const input = await messageHelperA.findMessageInput();
      await input.click();
      await input.type(line1);
      await input.press('Shift+Enter');
      await input.type(line2);
      await input.press('Enter');
      await expect(pageB.getByText(line1).last()).toBeVisible({ timeout: 15000 });
      await expect(pageB.getByText(line2).last()).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step('Sync long (~500-char) message intact in DM', async () => {
      const tailMarker = `DM_END_${unique}`;
      const longMsg = `DM_START_${unique} ${'Mezon realtime direct message '.repeat(14)}${tailMarker}`;
      await messageHelperA.sendTextMessage(longMsg);
      await expect(pageB.getByText(tailMarker).last()).toBeVisible({ timeout: 15000 });
      await expect(pageB.getByText(`DM_START_${unique}`).last()).toBeVisible({ timeout: 15000 });
    });
  });
});
