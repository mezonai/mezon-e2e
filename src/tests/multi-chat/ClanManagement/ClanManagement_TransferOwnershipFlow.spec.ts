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
const memberCredentials = AccountCredentials.accountKien3;

test.describe('Clan Management - Transfer Ownership Modal Flow (PR #14394)', () => {
  test('TC01: Owner opens Transfer Ownership, cancels modal preserving ownership, then transfers to member (PR #14394)', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const clanFactory = new ClanFactory();
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    let transferredToB = false;

    const [, memberUsername] = getUsernamesFromEmails([
      ownerCredentials.email,
      memberCredentials.email,
    ]);
    const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);
    await setupDualUsersSequentially(dual, ownerCredentials, memberCredentials, friendsUrl);

    try {
      await clanFactory.setupClan(ClanSetupHelper.configs.clanManagement, pageA);
      await clanFactory.ensureMemberJoined(clanPageA, clanPageB, memberUsername);

      await AllureReporter.step(
        'Open Transfer Ownership and verify Cancel preserves ownership',
        async () => {
          await clanPageA.openClanSettings();
          const transferTab = pageA.getByText(/^Transfer Ownership$/i).first();
          await expect(transferTab).toBeVisible({ timeout: 10000 });
          await transferTab.click();

          const memberRow = pageA
            .locator('[data-testid="transfer-ownership-member-row"]')
            .filter({ hasText: memberUsername })
            .first();
          await expect(memberRow).toBeVisible({ timeout: 10000 });
          await memberRow.locator('[data-testid="transfer-ownership-transfer-button"]').click();

          const cancelBtn = pageA.getByRole('button', { name: /^Cancel$/i }).last();
          await expect(cancelBtn).toBeVisible({ timeout: 5000 });
          await cancelBtn.click();

          // Still on Transfer Ownership tab after Cancel
          await expect(memberRow).toBeVisible({ timeout: 5000 });
        }
      );

      await AllureReporter.step('Confirm Transfer Ownership to member', async () => {
        const memberRow = pageA
          .locator('[data-testid="transfer-ownership-member-row"]')
          .filter({ hasText: memberUsername })
          .first();
        await memberRow.locator('[data-testid="transfer-ownership-transfer-button"]').click();

        await clanPageA.confirmTransferOwnership();
        transferredToB = true;

        await clanPageA.closeSettingsClanIfOpen();
      });
    } finally {
      await clanFactory.cleanupClan(transferredToB ? pageB : pageA).catch(() => {});
      await AuthHelper.logout(pageA).catch(() => {});
      await AuthHelper.logout(pageB).catch(() => {});
    }
  });
});
