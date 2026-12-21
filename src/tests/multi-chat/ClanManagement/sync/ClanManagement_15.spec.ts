import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';

const ownerCredentials = AccountCredentials.accountKien2;
const adminMemberCredentials = AccountCredentials.accountKien3;

test.describe('Clan Management - Ban Owner Guard & Confirm Save in Settings (PR #14379, #14341)', () => {
  test('TC01: Verify Administrator member cannot ban Clan Owner from Member List (PR #14379)', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanFactory = new ClanFactory();
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);

    const [ownerUsername, memberUsername] = getUsernamesFromEmails([
      ownerCredentials.email,
      adminMemberCredentials.email,
    ]);
    const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
    await setupDualUsersSequentially(dual, ownerCredentials, adminMemberCredentials, friendsUrl);

    try {
      await clanFactory.setupClan(ClanSetupHelper.configs.channelManagement, pageA);
      await clanFactory.ensureMemberJoined(clanPageA, clanPageB, memberUsername);

      const adminRole = `admin-guard-${Date.now().toString(36)}`;
      await AllureReporter.step(
        'Owner creates Administrator role and assigns to member',
        async () => {
          await clanPageA.openRoleSettingsPage();
          await clanPageA.addNewRoleOnClan(adminRole);
          await clanPageA.addRoleForUserByUsername(memberUsername, adminRole);
          await clanPageA.closeSettingsClanIfOpen();
        }
      );

      await AllureReporter.step(
        'Admin member right-clicks Clan Owner and sees no Ban option',
        async () => {
          await pageB.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });
          await clanPageB.openMemberList();
          const ownerDisplay = (
            await pageA
              .locator('[data-e2e="footer_profile-name"]')
              .first()
              .textContent()
              .catch(() => '')
          )?.trim();
          const memberItems = pageB.locator(
            '[data-e2e="chat-channel_message-member_list-item"], [data-e2e="clan_page-secondary_side_bar-member"]'
          );
          const ownerItem = memberItems.filter({ hasText: ownerDisplay || ownerUsername }).first();
          await expect(ownerItem).toBeVisible({ timeout: 10000 });
          await ownerItem.click({ button: 'right' });

          await expect(
            pageB.locator('[role="menuitem"], .contexify_item').filter({ hasText: /^Ban$/i })
          ).toHaveCount(0);
          await pageB.keyboard.press('Escape');
        }
      );

      await AllureReporter.step(
        'Owner verifies unsaved Voice Access change shows Save/Reset bar (PR #14341)',
        async () => {
          await clanPageA.openClanSettings();
          const voiceAccessTab = pageA.getByText(/^Voice Access$/i).first();
          await expect(voiceAccessTab).toBeVisible({ timeout: 5000 });
          await voiceAccessTab.click();

          const switchBtn = pageA.locator('[role="switch"]').first();
          await expect(switchBtn).toBeVisible({ timeout: 5000 });
          await switchBtn.click();

          const saveChanges = pageA.getByRole('button', { name: /^Save Changes$/i }).first();
          const resetBtn = pageA.getByRole('button', { name: /^Reset$/i }).first();
          await expect(saveChanges).toBeVisible({ timeout: 5000 });
          await expect(resetBtn).toBeVisible({ timeout: 5000 });
          await resetBtn.click();
          await expect(saveChanges).toBeHidden({ timeout: 5000 });
          await clanPageA.closeSettingsClanIfOpen();
        }
      );
    } finally {
      await clanFactory.cleanupClan(pageA).catch(() => {});
      await AuthHelper.logout(pageA).catch(() => {});
      await AuthHelper.logout(pageB).catch(() => {});
    }
  });
});
