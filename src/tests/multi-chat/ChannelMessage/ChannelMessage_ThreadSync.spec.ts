import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { ThreadStatus } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';

test.describe('Channel Messages - Public Thread Sync & Private Thread Isolation', () => {
  const accountA = AccountCredentials['account2-1'];
  const accountB = AccountCredentials['account2-2'];
  const [userNameA, userNameB] = getUsernamesFromEmails([accountA.email, accountB.email]);
  const directFriendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
  let clanFactory: ClanFactory | undefined;

  test.beforeEach(async ({ dual }) => {
    await setupDualUsersSequentially(dual, accountA, accountB, directFriendsUrl);
  });

  test.afterEach(async ({ dual }) => {
    const factoryToCleanup = clanFactory;
    clanFactory = undefined;
    try {
      await factoryToCleanup?.cleanupClan(dual.pageA);
    } finally {
      await dual.parallel({
        A: page => AuthHelper.logout(page),
        B: page => AuthHelper.logout(page),
      });
    }
  });

  test('TC01: User A and User B exchange messages in a public thread while private thread stays hidden from User B', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['thread', 'multi-user', 'private-thread'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messageHelperA = new MessageTestHelpers(pageA);
    const messageHelperB = new MessageTestHelpers(pageB);

    const unique = Date.now().toString(36).slice(-6);
    const rootMessage = `Thread root ${unique}`;
    const publicThreadName = `pub-th-${unique}`;
    const privateThreadName = `priv-th-${unique}`;
    const threadMsgA = `Thread hello ${unique}`;
    const threadMsgB = `Thread reply ${unique}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step('User A creates clan and invites User B', async () => {
      await currentFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'ThreadSync',
          suiteName: 'Thread Multi-Chat Sync',
        }),
        pageA
      );
      await clanPageA.clickButtonInvitePeopleFromMenu();
      const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
      await clanPageB.joinClanByUrlInvite(inviteUrl);
    });

    await AllureReporter.step(
      'User A creates public thread from message and sends message',
      async () => {
        await messageHelperA.sendTextMessage(rootMessage);
        const rootLocator = messageHelperA
          .getMessageItemLocator()
          .filter({ hasText: rootMessage })
          .last();
        await expect(rootLocator).toBeVisible({ timeout: 10000 });

        await messageHelperA.createThread(rootLocator, publicThreadName);
        await clanPageA.openChannelByName(publicThreadName);
        await messageHelperA.sendTextMessage(threadMsgA);
        await expect(pageA.getByText(threadMsgA).last()).toBeVisible({ timeout: 10000 });
      }
    );

    await AllureReporter.step(
      'User B opens public thread, sees User A message, and replies',
      async () => {
        const threadsBtnB = pageB
          .locator('button[title="Threads"], button[aria-label="Threads"]')
          .first();
        await expect(threadsBtnB).toBeVisible({ timeout: 5000 });
        await threadsBtnB.click();

        const threadItemB = pageB.getByText(publicThreadName).last();
        await expect(threadItemB).toBeVisible({ timeout: 10000 });
        await threadItemB.click();

        await expect(pageB.getByText(threadMsgA).last()).toBeVisible({ timeout: 15000 });

        await messageHelperB.sendTextMessage(threadMsgB);
        await expect(pageA.getByText(threadMsgB).last()).toBeVisible({ timeout: 15000 });
      }
    );

    await AllureReporter.step(
      'User A creates a private thread and User B does not see it',
      async () => {
        await clanPageA.openChannelByName('general');
        await clanPageA.createThread(privateThreadName, ThreadStatus.PRIVATE);
        expect(await clanPageA.isNewThreadPresent(privateThreadName)).toBe(true);

        await expect(pageB.getByText(privateThreadName)).toBeHidden({ timeout: 5000 });
      }
    );
  });
});
