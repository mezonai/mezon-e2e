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

test.describe('Clan Management - Voice Access Setting & Permission Gating', () => {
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

  test('TC01: Clan owner toggles Direct Voice Access setting with persistence while regular member cannot see moderation tabs', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that the clan owner can toggle Direct Voice Access in Clan Settings -> Voice Access and the state persists across reopen, while a regular member does not see Voice Access or Join Requests tabs.
    `);
    await AllureReporter.addLabels({
      tag: ['clan-management', 'voice-access', 'permissions', 'multi-user'],
    });

    await AllureReporter.step('User A and User B establish mutual friendship', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const clanFactory = new ClanFactory();

    try {
      await AllureReporter.step('User A creates clan and invites User B', async () => {
        await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
        await clanPageA.clickButtonInvitePeopleFromMenu();
        const inviteUrl = await clanPageA.inviteUserToClanByUsername(userNameB);
        await clanPageB.joinClanByUrlInvite(inviteUrl);
      });

      await AllureReporter.step(
        'User A toggles Direct Voice Access OFF and verifies persistence on reopen',
        async () => {
          await clanPageA.openClanSettings();
          const voiceAccessTab = pageA.getByText(/^Voice Access$/i).first();
          await expect(voiceAccessTab).toBeVisible({ timeout: 5000 });
          await voiceAccessTab.click();

          const switchBtn = pageA.getByRole('switch', { name: /Direct Voice Access/i }).first();
          await expect(switchBtn).toBeVisible({ timeout: 5000 });
          const initialState = await switchBtn.getAttribute('aria-checked');
          const targetState = initialState === 'true' ? 'false' : 'true';

          await switchBtn.click();
          await expect(switchBtn).toHaveAttribute('aria-checked', targetState, { timeout: 5000 });
          const saveBtn = clanPageA.selector.buttons.saveChanges.first();
          if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
            await saveBtn.click();
            await expect(saveBtn).toBeHidden({ timeout: 8000 });
          }
          await pageA.waitForTimeout(1000);

          await clanPageA.closeSettingsClan();
          await expect(switchBtn).toBeHidden({ timeout: 5000 });
          await clanPageA.openClanSettings();
          const reopenedTab = pageA.getByText(/^Voice Access$/i).first();
          await expect(reopenedTab).toBeVisible({ timeout: 5000 });
          await reopenedTab.click();
          await expect(
            pageA.getByRole('switch', { name: /Direct Voice Access/i }).first()
          ).toHaveAttribute('aria-checked', targetState, { timeout: 5000 });

          await clanPageA.closeSettingsClan();
        }
      );

      await AllureReporter.step(
        'Regular member User B does not see Voice Access or Join Requests in Clan Settings',
        async () => {
          await clanPageB.openClanSettings();
          await expect(pageB.getByText(/^Voice Access$/i)).toHaveCount(0);
          await expect(pageB.getByText(/^Join Requests$/i)).toHaveCount(0);
          await clanPageB.closeSettingsClan();
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
