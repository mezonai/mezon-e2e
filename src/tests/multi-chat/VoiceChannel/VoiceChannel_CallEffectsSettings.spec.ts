import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { FriendPage } from '@/pages/FriendPage';
import { ROUTES } from '@/selectors';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, type Page } from '@playwright/test';

async function openCallEffectsTab(page: Page): Promise<boolean> {
  const moreBtn = page
    .locator('button[title="More options"], button[aria-label="More options"]')
    .first();
  await expect(moreBtn).toBeVisible({ timeout: 10000 });
  await moreBtn.click();

  const settingsItem = page
    .getByRole('menuitem', { name: /^Settings$/i })
    .or(page.getByText(/^Settings$/i))
    .first();
  const hasSettings = await settingsItem.isVisible({ timeout: 3000 }).catch(() => false);
  if (!hasSettings) return false;
  await settingsItem.click();

  const handsTab = page.getByRole('button', { name: /Hands & reactions/i }).first();
  const hasTab = await handsTab.isVisible({ timeout: 5000 }).catch(() => false);
  if (!hasTab) {
    await page.keyboard.press('Escape').catch(() => {});
    return false;
  }
  await handsTab.click();
  return true;
}

async function setSwitchState(page: Page, labelRegex: RegExp, targetChecked: boolean) {
  const switchInput = page.getByRole('switch', { name: labelRegex }).first();
  await expect(switchInput).toBeAttached({ timeout: 5000 });
  const isChecked = await switchInput.isChecked();
  if (isChecked !== targetChecked) {
    await switchInput.locator('..').click();
    await expect(switchInput).toBeChecked({ checked: targetChecked, timeout: 5000 });
  }
}

test.describe('Voice Channel - Call Settings Hands & Reactions Toggle (PR #14486)', () => {
  const accountA = AccountCredentials['account2-3'];
  const accountB = AccountCredentials['account2-4'];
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
        A: async page => {
          await AuthHelper.logout(page);
        },
        B: async page => {
          await AuthHelper.logout(page);
        },
      });
    }
  });

  test('Verify Show raised hands toggle hides and restores raised hand indicator in call', async ({
    dual,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['voice-channel', 'call-settings', 'pr-14486'] });
    await AllureReporter.addDescription(`
      **Test Objective:** Verify User A can turn off "Show raised hands" in Call Settings -> Hands & reactions so User B's raised hand is hidden, and turning it back on reveals it.
    `);

    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);

    const unique = Date.now().toString(36).slice(-6);
    const voiceChannelName = `vc-effects-${unique}`.slice(0, 20);

    await AllureReporter.step('Ensure mutual friends and create voice channel', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);

      const currentFactory = new ClanFactory();
      clanFactory = currentFactory;
      await currentFactory.setupClan(
        ClanSetupHelper.createConfig({
          clanNamePrefix: 'VoiceEffects',
          suiteName: 'Voice Channel Call Effects',
        }),
        pageA
      );
      await clanPageA.createNewChannel(ChannelType.VOICE, voiceChannelName);
      expect(await clanPageA.isNewChannelPresent(voiceChannelName)).toBe(true);
      await currentFactory.ensureMemberJoined(clanPageA, clanPageB, userNameB);
    });

    await AllureReporter.step('Both users join the voice channel', async () => {
      expect(await clanPageA.joinVoiceChannel(voiceChannelName)).toBe(true);
      expect(await clanPageB.joinVoiceChannel(voiceChannelName)).toBe(true);
      await expect(pageA.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
      await clanPageA.verifyVoiceParticipantVisible(userNameB);
    });

    await AllureReporter.step('User A turns off Show raised hands in Call Settings', async () => {
      const opened = await openCallEffectsTab(pageA);
      test.skip(!opened, 'Call Settings Hands & reactions tab (PR #14486) is not deployed yet');

      await setSwitchState(pageA, /Show raised hands/i, false);
      await pageA.locator('button[title="Close settings"]').first().click();
    });

    const raisedHandPillA = pageA
      .locator('div.bg-white.rounded-full')
      .filter({ hasText: userNameB })
      .first();

    await AllureReporter.step(
      'User B raises hand and User A does not see the raised hand pill while hidden',
      async () => {
        const raiseHandBtnB = pageB.getByRole('button', { name: /^Raise Hand$/i });
        await expect(raiseHandBtnB).toBeVisible({ timeout: 5000 });
        await raiseHandBtnB.click();
        await expect(pageB.getByRole('button', { name: /^Lower Hand$/i })).toBeVisible({
          timeout: 5000,
        });

        await pageA.waitForTimeout(1500);
        await expect(raisedHandPillA).toBeHidden();
      }
    );

    await AllureReporter.step(
      'User A re-enables Show raised hands and sees User B raised hand pill',
      async () => {
        const opened = await openCallEffectsTab(pageA);
        expect(opened).toBe(true);
        await setSwitchState(pageA, /Show raised hands/i, true);
        await pageA.locator('button[title="Close settings"]').first().click();

        await expect(raisedHandPillA).toBeVisible({ timeout: 10000 });

        const lowerHandBtnB = pageB.getByRole('button', { name: /^Lower Hand$/i });
        await lowerHandBtnB.click();
        await expect(raisedHandPillA).toBeHidden({ timeout: 10000 });
      }
    );
  });
});
