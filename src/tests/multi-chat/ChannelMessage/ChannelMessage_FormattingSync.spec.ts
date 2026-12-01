import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Channel Messages - Realtime Formatting & Content Sync', () => {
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

  test('TC01: User A sends code block, inline markdown, link, Unicode emoji, multiline, and long message in channel and User B receives all in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that fenced code blocks, inline markdown, HTTPS links, Unicode/emoji text, Shift+Enter multiline messages, and long (~500-char) payloads sync accurately in realtime in a clan channel.
    `);

    await AllureReporter.addLabels({
      tag: ['channel-message', 'formatting', 'markdown', 'unicode', 'realtime-sync', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      await AllureReporter.step('Sync fenced code block', async () => {
        const codeSnippet = `const syncCheck_${unique} = true;`;
        await messageHelperA.sendTextMessage(`\`\`\`ts\n${codeSnippet}\n\`\`\``);
        await expect(pageB.getByText(codeSnippet).last()).toBeVisible({ timeout: 15000 });
      });

      await AllureReporter.step('Sync inline markdown (bold, italic, inline code)', async () => {
        const boldWord = `chBold_${unique}`;
        const italicWord = `chItalic_${unique}`;
        const codeWord = `chCode_${unique}`;
        await messageHelperA.sendTextMessage(`**${boldWord}** *${italicWord}* \`${codeWord}\``);
        await expect(pageB.getByText(boldWord).last()).toBeVisible({ timeout: 15000 });
        await expect(pageB.getByText(italicWord).last()).toBeVisible({ timeout: 15000 });
        await expect(pageB.getByText(codeWord).last()).toBeVisible({ timeout: 15000 });
      });

      await AllureReporter.step('Sync clickable HTTPS URL', async () => {
        const urlText = `https://mezon.ai/?ref=${unique}`;
        await messageHelperA.sendTextMessage(`Check link ${unique} ${urlText}`);
        await expect(pageB.locator(`a[href*="mezon.ai/?ref=${unique}"]`).last()).toBeVisible({
          timeout: 15000,
        });
      });

      await AllureReporter.step('Sync Unicode emoji and multi-script UTF-8 text', async () => {
        const unicodeMsg = `🚀🔥 Xin chào Mezon 日本語 ${unique}`;
        await messageHelperA.sendTextMessage(unicodeMsg);
        await expect(pageB.getByText(unicodeMsg).last()).toBeVisible({ timeout: 15000 });
      });

      await AllureReporter.step('Sync multiline message via Shift+Enter', async () => {
        const line1 = `Channel line1 ${unique}`;
        const line2 = `Channel line2 ${unique}`;
        const input = await messageHelperA.findMessageInput();
        await input.click();
        await input.type(line1);
        await input.press('Shift+Enter');
        await input.type(line2);
        await input.press('Enter');
        await expect(pageB.getByText(line1).last()).toBeVisible({ timeout: 15000 });
        await expect(pageB.getByText(line2).last()).toBeVisible({ timeout: 15000 });
      });

      await AllureReporter.step('Sync long (~500-char) message intact', async () => {
        const tailMarker = `END_${unique}`;
        const longMsg = `START_${unique} ${'Mezon realtime channel payload '.repeat(14)}${tailMarker}`;
        await messageHelperA.sendTextMessage(longMsg);
        await expect(pageB.getByText(tailMarker).last()).toBeVisible({ timeout: 15000 });
        await expect(pageB.getByText(`START_${unique}`).last()).toBeVisible({ timeout: 15000 });
      });
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
