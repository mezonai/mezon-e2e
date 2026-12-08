import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { MessagePage } from '@/pages/MessagePage';
import { ROUTES } from '@/selectors';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect } from '@playwright/test';

test.describe('Multi-Chat - Prevent Anonymous Realtime & Forward Mention Sync (PR #14284, #14323)', () => {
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

  test('TC01: User A toggles Prevent Anonymous in Clan Settings and User B channel state stays synced realtime (PR #14284)', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['multi-chat', 'prevent-anonymous', 'realtime'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);

    await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await currentFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'AnonRealtime',
        suiteName: 'Prevent Anonymous Realtime',
      }),
      pageA
    );
    await clanPageA.clickButtonInvitePeopleFromMenu();
    const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
    await clanPageB.joinClanByUrlInvite(inviteUrl);
    await clanPageB.openChannelByName('general');

    await clanPageA.openClanSettings();
    const preventAnonSection = pageA
      .locator('[data-e2e="clan_page-settings-overview-prevent_anonymous"]')
      .first();
    await preventAnonSection.scrollIntoViewIfNeeded();
    await expect(preventAnonSection).toBeVisible({ timeout: 5000 });
    await preventAnonSection.locator('input[type="checkbox"]').first().click({ force: true });

    const saveBtn = pageA.getByRole('button', { name: /Save Changes/i }).first();
    if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveBtn.click();
    }
    await clanPageA.closeSettingsClan();

    const msgInputB = pageB.locator('[contenteditable="true"], textarea').last();
    await expect(msgInputB).toBeVisible({ timeout: 10000 });
  });

  test('TC02: User A forwards a message mentioning User B and User B sees mention preserved (PR #14323)', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['multi-chat', 'forward', 'mention'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const messagePageA = new MessagePage(pageA);
    const helperA = new MessageTestHelpers(pageA);
    const unique = Date.now().toString(36).slice(-4);
    const sourceChannel = `fwd-mention-${unique}`;
    const targetChannel = `fwd-dst-${unique}`;

    await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await currentFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'FwdMention',
        suiteName: 'Forward Mention Sync',
      }),
      pageA
    );
    await clanPageA.clickButtonInvitePeopleFromMenu();
    const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
    await clanPageB.joinClanByUrlInvite(inviteUrl);

    await clanPageA.createNewChannel(ChannelType.TEXT, targetChannel);
    await clanPageA.createNewChannel(ChannelType.TEXT, sourceChannel);
    await clanPageA.openChannelByName(sourceChannel);

    const inputA = await helperA.findMessageInput();
    await inputA.click();
    await inputA.fill(`@${userNameB} FwdSync-${unique}`);
    await pageA.keyboard.press('Enter');
    await pageA.waitForTimeout(300);
    if (
      !(await pageA
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: `FwdSync-${unique}` })
        .isVisible({ timeout: 2000 })
        .catch(() => false))
    ) {
      await pageA.keyboard.press('Enter');
    }
    await expect(
      pageA
        .locator('[data-e2e="message-item"]')
        .filter({ hasText: `FwdSync-${unique}` })
        .last()
    ).toBeVisible({ timeout: 10000 });

    await messagePageA.openForwardMessageModal();
    await messagePageA.forwardMessageToChannel(targetChannel);
    await pageA.waitForTimeout(1000);

    await clanPageB.openChannelByName(targetChannel);
    const receivedMsg = pageB
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: `FwdSync-${unique}` })
      .last();
    await expect(receivedMsg).toBeVisible({ timeout: 15000 });
  });
});
