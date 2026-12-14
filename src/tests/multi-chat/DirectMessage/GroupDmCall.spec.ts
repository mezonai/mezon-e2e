import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { DmCallPage } from '@/pages/DmCallPage';
import { FriendPage } from '@/pages/FriendPage';
import { MessagePage } from '@/pages/MessagePage';
import { LoginPage } from '@/pages/LoginPage';
import { ROUTES } from '@/selectors';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { createMultiTest } from '@/fixtures/dual.fixture';

const { test, expect } = createMultiTest(['A', 'B', 'C'] as const);

test.describe('Direct Messages - three-member group call', () => {
  test.setTimeout(240000);
  const accounts = [
    AccountCredentials.accountKien4,
    AccountCredentials.accountKien5,
    AccountCredentials.accountKien6,
  ] as const;
  const [userA, userB, userC] = getUsernamesFromEmails(accounts.map(account => account.email));
  const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ multi }) => {
    await Promise.all(
      (['A', 'B', 'C'] as const).map(async (key, index) => {
        const page = multi.page(key);
        const auth = await AuthHelper.setupAuthWithEmailPassword(page, accounts[index]);
        await AuthHelper.prepareBeforeTest(page, friendsUrl, auth);
        await new LoginPage(page).waitForAuthenticatedAppReady();
      })
    );
  });

  test.afterEach(async ({ multi }) => {
    await Promise.allSettled(
      (['A', 'B', 'C'] as const).map(async key => {
        const page = multi.page(key);
        if (page.isClosed()) return;
        try {
          await new DmCallPage(page).dismissIfPresent();
        } finally {
          await AuthHelper.logout(page);
        }
      })
    );
  });

  test('all three members join, one member leaves, and another member ends the call', async ({
    multi,
  }) => {
    const pageA = multi.page('A');
    const pageB = multi.page('B');
    const pageC = multi.page('C');
    const friendA = new FriendPage(pageA);
    const friendB = new FriendPage(pageB);
    const friendC = new FriendPage(pageC);

    await FriendHelper.ensureMutualFriends(friendA, friendB, userA, userB);
    await FriendHelper.ensureMutualFriends(friendA, friendC, userA, userC);

    const groupName = `group-call-${Date.now().toString(36)}`;
    const messageA = new MessagePage(pageA);
    await messageA.openSelectFriendsModal();
    await messageA.pickFriendByName(userB);
    await messageA.pickFriendByName(userC);
    await messageA.submitCreate();
    await messageA.updateNameGroupChatDM(groupName);

    for (const page of [pageB, pageC]) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await new LoginPage(page).waitForAuthenticatedAppReady();
      const groupItem = page.getByText(groupName, { exact: true }).first();
      await expect(groupItem).toBeVisible({ timeout: 15000 });
      await groupItem.click();
      await expect(page.locator(generateE2eSelector('mention.input')).first()).toBeVisible({
        timeout: 10000,
      });
    }

    const callA = new DmCallPage(pageA);
    const callB = new DmCallPage(pageB);
    const callC = new DmCallPage(pageC);
    await callA.start();
    await Promise.all([callB.expectRinging(), callC.expectRinging()]);
    await Promise.all([callB.answer(), callC.answer()]);
    await Promise.all([callA.expectConnected(), callB.expectConnected(), callC.expectConnected()]);

    await callB.end();
    await expect(callB.endButton).toBeHidden({ timeout: 15000 });
    await Promise.all([callA.expectConnected(), callC.expectConnected()]);

    await callC.end();
    await Promise.all([callA.expectIdle(), callB.expectIdle(), callC.expectIdle()]);
  });
});
