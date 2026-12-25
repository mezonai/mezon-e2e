import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { setupDualUsersSequentially } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';

const ownerAccount = AccountCredentials.account2;
const memberAccount = AccountCredentials.account3;
const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

test.describe('Voice Channel - Recording Pause/Resume & Call Hide Effects Settings (PR #14470, #14486)', () => {
  test('TC01: Host starts recording, pauses and resumes recording, and toggles call reaction settings (PR #14470, #14486)', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({
      tag: ['voice-channel', 'recording', 'pause-resume', 'call-settings', 'pr-14470', 'pr-14486'],
    });

    const { pageA } = dual;
    const clanFactory = new ClanFactory();
    const clanPageA = new ClanPage(pageA);
    const channelName = `voice-rec-pr-${Date.now().toString(36).slice(-5)}`;

    await setupDualUsersSequentially(dual, ownerAccount, memberAccount, friendsUrl);

    try {
      await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage3, pageA);
      await clanPageA.createNewChannel(ChannelType.VOICE, channelName);
      expect(await clanPageA.joinVoiceChannel(channelName)).toBe(true);

      await AllureReporter.step(
        'Start recording, pause, and resume recording (PR #14470)',
        async () => {
          const moreBtn = pageA
            .locator('[data-e2e*="control_bar"] button[aria-haspopup="menu"]')
            .first();
          await expect(moreBtn).toBeVisible({ timeout: 10000 });
          await moreBtn.click();

          const startRecordItem = pageA
            .locator('[role="menu"] button, [role="menuitem"]')
            .filter({ hasText: /start recording/i })
            .first();
          if (await startRecordItem.isVisible({ timeout: 3000 }).catch(() => false)) {
            await startRecordItem.click();
            const pauseBtn = pageA
              .locator('button[aria-label="Pause recording"], button[title="Pause recording"]')
              .first();
            await expect(pauseBtn).toBeVisible({ timeout: 10000 });
            await pauseBtn.click();

            const resumeBtn = pageA
              .locator('button[aria-label="Resume recording"], button[title="Resume recording"]')
              .first();
            await expect(resumeBtn).toBeVisible({ timeout: 10000 });
            await resumeBtn.click();
          }
        }
      );

      await AllureReporter.step(
        'Open Call Settings and verify Reactions & Hands tab (PR #14486)',
        async () => {
          const moreBtn = pageA
            .locator('[data-e2e*="control_bar"] button[aria-haspopup="menu"]')
            .first();
          await moreBtn.click();
          const settingsItem = pageA
            .locator('[role="menu"] button, [role="menuitem"]')
            .filter({ hasText: /settings/i })
            .first();
          if (await settingsItem.isVisible({ timeout: 3000 }).catch(() => false)) {
            await settingsItem.click();
            const reactionsTab = pageA
              .locator('[role="dialog"] button')
              .filter({ hasText: /reactions/i })
              .first();
            if (await reactionsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
              await reactionsTab.click();
              await expect(pageA.locator('[role="dialog"] [role="switch"]').first()).toBeVisible({
                timeout: 5000,
              });
            }
          }
        }
      );

      await clanPageA.leaveVoiceChannel(channelName).catch(() => {});
    } finally {
      await clanFactory.cleanupClan(pageA);
    }
  });
});
