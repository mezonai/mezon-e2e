import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ChannelSettingPage } from '@/pages/ChannelSettingPage';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { ChannelType, ThreadStatus } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { ThreadTestHelpers } from '@/utils/threadHelpers';

const ownerCredentials = AccountCredentials.accountKien1;
const memberCredentials = AccountCredentials.accountKien2;

test.describe('Channel Override - Manage Threads permission', () => {
  test('TC01: Verify channel-level Manage Threads override allows archiving/deleting in overridden channel only', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanFactory = new ClanFactory();
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const channelSettingsA = new ChannelSettingPage(pageA);

    const [, memberUsername] = getUsernamesFromEmails([
      ownerCredentials.email,
      memberCredentials.email,
    ]);
    const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
    await setupDualUsersSequentially(dual, ownerCredentials, memberCredentials, friendsUrl);

    try {
      await clanFactory.setupClan(ClanSetupHelper.configs.channelManagement, pageA);
      await clanPageA.clickButtonInvitePeopleFromMenu();
      const inviteUrl = await clanPageA.inviteUserToClanByUsername(memberUsername);
      await clanPageB.joinClanByUrlInvite(inviteUrl);

      const channelAllow = `thr-allow-${Date.now().toString(36)}`;
      const channelDeny = `thr-deny-${Date.now().toString(36)}`;
      expect(await clanPageA.createNewChannel(ChannelType.TEXT, channelAllow)).toBe(true);
      expect(await clanPageA.createNewChannel(ChannelType.TEXT, channelDeny)).toBe(true);

      const threadInAllow = `t-allow-${Date.now().toString(36)}`;
      const threadInDeny = `t-deny-${Date.now().toString(36)}`;

      await clanPageA.openChannelByName(channelAllow);
      await clanPageA.createThread(threadInAllow, ThreadStatus.PUBLIC);

      await clanPageA.openChannelByName(channelDeny);
      await clanPageA.createThread(threadInDeny, ThreadStatus.PUBLIC);

      await AllureReporter.step(
        'Owner sets Manage Threads ALLOW override on channelAllow for @everyone',
        async () => {
          await clanPageA.openChannelSettings(channelAllow);
          await channelSettingsA.setPrivateMode(true);
          await channelSettingsA.openAddMembersRolesModal();
          await channelSettingsA.addMembersAndRolesForPrivateChannel(undefined, memberUsername);
          await channelSettingsA.allowChannelPermission('Manage Threads');
          await channelSettingsA.savePermissionChanges();
          await channelSettingsA.closeChannelSettings();
        }
      );

      await AllureReporter.step('Member can archive thread in channelAllow', async () => {
        await pageB.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });
        await clanPageB.openChannelByName(channelAllow);
        await pageB.getByText(threadInAllow, { exact: true }).first().click({ button: 'right' });
        const archiveAction = pageB.getByText(/^Archive Thread$/i).last();
        await expect(archiveAction).toBeVisible({ timeout: 5000 });
        await archiveAction.click();
        const confirmArchive = pageB.getByRole('button', { name: /^Archive$/i }).last();
        await expect(confirmArchive).toBeVisible({ timeout: 5000 });
        await confirmArchive.click();
        await expect(pageB.getByText(threadInAllow, { exact: true })).toHaveCount(0, {
          timeout: 10000,
        });
      });

      await AllureReporter.step(
        'Member cannot archive or delete thread in channelDeny',
        async () => {
          await clanPageB.openChannelByName(channelDeny);
          await pageB.getByText(threadInDeny, { exact: true }).first().click({ button: 'right' });
          await expect(pageB.getByText(/^Delete Thread$/i)).toBeHidden();
          await expect(pageB.getByText(/^Archive Thread$/i)).toBeHidden();
          await pageB.keyboard.press('Escape');
        }
      );

      await AllureReporter.step(
        'Owner switches Manage Threads override to DENY on channelAllow and member loses access',
        async () => {
          await clanPageA.openChannelSettings(channelAllow);
          await channelSettingsA.openPermissionsTab();
          await channelSettingsA.denyChannelPermission('Manage Threads');
          await channelSettingsA.savePermissionChanges();
          await channelSettingsA.closeChannelSettings();

          const thread2 = `t-deny2-${Date.now().toString(36)}`;
          await clanPageA.openChannelByName(channelAllow);
          await clanPageA.createThread(thread2, ThreadStatus.PUBLIC);

          await clanPageB.openChannelByName(channelAllow);
          await pageB.getByText(thread2, { exact: true }).first().click({ button: 'right' });
          await expect(pageB.getByText(/^Delete Thread$/i)).toBeHidden();
          await expect(pageB.getByText(/^Archive Thread$/i)).toBeHidden();
          await pageB.keyboard.press('Escape');

          await new ThreadTestHelpers(pageA).deleteThread(thread2).catch(() => {});
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA).catch(() => {});
      await AuthHelper.logout(pageA).catch(() => {});
      await AuthHelper.logout(pageB).catch(() => {});
    }
  });
});
