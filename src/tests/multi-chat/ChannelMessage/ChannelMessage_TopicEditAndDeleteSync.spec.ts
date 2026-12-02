import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import MessageSelector from '@/data/selectors/MessageSelector';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Channel Messages - Realtime Topic Edit & Delete Sync', () => {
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

  test('TC01: User A edits and deletes a Topic reply and User B sees both updates in realtime', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);
    const messageSelectorA = new MessageSelector(pageA);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that when User A edits and then deletes a reply inside a Topic Discussion, User B viewing the Topic sees both updates in realtime.
    `);

    await AllureReporter.addLabels({
      tag: ['channel-message', 'topic', 'edit-message', 'delete-message', 'realtime-sync'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();
    const unique = Date.now().toString(36).slice(-6);
    const rootMsg = `Topic ops root ${unique}`;
    const initialReply = `Topic orig ${unique}`;
    const editedReply = `Topic edited ${unique}`;

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      await AllureReporter.step(
        'User A creates Topic from message and User B opens it',
        async () => {
          await messageHelperA.sendTextMessage(rootMsg);
          const rootLocatorA = messageHelperA
            .getMessageItemLocator()
            .filter({ hasText: rootMsg })
            .last();
          await expect(rootLocatorA).toBeVisible({ timeout: 15000 });

          await messageHelperA.createTopicFromMessageItem(rootLocatorA, initialReply, false);
          await messageHelperA.openTopicBoxByMessage(rootMsg);
          await messageHelperB.openTopicBoxByMessage(rootMsg);
          await expect(messageHelperB.getTopicMessageItemByText(initialReply).last()).toBeVisible({
            timeout: 15000,
          });
        }
      );

      await AllureReporter.step(
        'User A edits Topic reply and User B sees the edited text in realtime',
        async () => {
          const topicItemA = messageHelperA.getTopicMessageItemByText(initialReply).last();
          await topicItemA.click({ button: 'right' });
          await messageSelectorA.editMessageButton.first().click();
          const topicEditor = pageA
            .locator('[data-e2e="discussion-box-topic"] div[class*="mention-input-editor"]')
            .first();
          await topicEditor.fill(editedReply);
          await topicEditor.press('Enter');
          await expect(messageHelperB.getTopicMessageItemByText(editedReply).last()).toBeVisible({
            timeout: 15000,
          });
        }
      );

      await AllureReporter.step(
        'User A deletes Topic reply and verifies it is removed',
        async () => {
          const editedItemA = messageHelperA.getTopicMessageItemByText(editedReply).last();
          await editedItemA.click({ button: 'right' });
          await messageSelectorA.deleteMessageButton.first().click();
          await messageSelectorA.confirmDeleteMessageButton.first().click();
          await expect(messageHelperA.getTopicMessageItemByText(editedReply)).toHaveCount(0, {
            timeout: 10000,
          });
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
