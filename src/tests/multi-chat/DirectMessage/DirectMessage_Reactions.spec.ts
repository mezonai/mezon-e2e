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

test.describe('Direct Message - Realtime Emoji Reactions Sync', () => {
  const accountA = AccountCredentials['account2-1'];
  const accountB = AccountCredentials['account2-2'];
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ dual }) => {
    await setupDualUsersSequentially(dual, accountA, accountB, directFriendsUrl);
  });

  test.afterEach(async ({ dual }) => {
    await dual.parallel({
      A: page => AuthHelper.logout(page),
      B: page => AuthHelper.logout(page),
    });
  });

  test('TC01: User B adds quick emoji reaction on DM message, User A sees it and increments/toggles count in realtime', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'reaction', 'multi-user'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    const unique = Date.now().toString(36).slice(-6);
    const dmMessage = `DM react target ${unique}`;

    await AllureReporter.step('Ensure mutual friends and open DM', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
      await Promise.all([friendPageA.createDM(userNameB), friendPageB.createDM(userNameA)]);
    });

    await AllureReporter.step(
      'User B sends separator and User A sends target message',
      async () => {
        await messageHelperB.sendTextMessage(`sep ${unique}`);
        await expect(pageA.getByText(`sep ${unique}`).last()).toBeVisible({ timeout: 15000 });

        await messageHelperA.sendTextMessage(dmMessage);
        const msgItemB = messageHelperB
          .getMessageItemLocator()
          .filter({ hasText: dmMessage })
          .last();
        await expect(msgItemB).toBeVisible({ timeout: 15000 });
      }
    );

    await AllureReporter.step(
      'User B adds quick reaction via context menu and User A sees it',
      async () => {
        const msgItemB = messageHelperB
          .getMessageItemLocator()
          .filter({ hasText: dmMessage })
          .last();
        await msgItemB.click({ button: 'right' });

        const addReactionItem = pageB.getByRole('menuitem', { name: /^Add Reaction$/i }).first();
        await expect(addReactionItem).toBeVisible({ timeout: 5000 });
        await addReactionItem.click();

        const pickerEmoji = pageB.locator('img[src*="emojis"]').last();
        await expect(pickerEmoji).toBeVisible({ timeout: 5000 });
        await pickerEmoji.click();

        const reactionPillB = pageB.getByRole('button', { name: '1' }).last();
        await expect(reactionPillB).toBeVisible({ timeout: 10000 });

        const reactionPillA = pageA.getByRole('button', { name: '1' }).last();
        await expect(reactionPillA).toBeVisible({ timeout: 10000 });
      }
    );

    await AllureReporter.step(
      'User A clicks reaction pill to increment count to 2 and toggles back to 1',
      async () => {
        const reactionPillA = pageA.getByRole('button', { name: '1' }).last();
        await reactionPillA.click();

        await expect(pageA.getByRole('button', { name: '2' }).last()).toBeVisible({
          timeout: 10000,
        });
        await expect(pageB.getByRole('button', { name: '2' }).last()).toBeVisible({
          timeout: 10000,
        });

        await pageA.getByRole('button', { name: '2' }).last().click();
        await expect(pageA.getByRole('button', { name: '1' }).last()).toBeVisible({
          timeout: 10000,
        });
        await expect(pageB.getByRole('button', { name: '1' }).last()).toBeVisible({
          timeout: 10000,
        });
      }
    );
  });
});
