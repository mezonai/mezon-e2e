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
import { expect } from '@playwright/test';

test.describe('Voice Channel - Breakout Rooms Flow', () => {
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

  test('TC01: Host creates and opens breakout rooms, participant joins assigned room, and host closes breakout rooms', async ({
    dual,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'breakout-rooms'] });
    const { pageA, pageB } = dual;
    const friendPageA = new FriendPage(pageA);
    const friendPageB = new FriendPage(pageB);
    const clanPageA = new ClanPage(pageA);
    const clanPageB = new ClanPage(pageB);
    const unique = Date.now().toString(36).slice(-6);
    const mainVoiceName = `main-vc-${unique}`;
    const boRoom1 = `bo-1-${unique}`;
    const boRoom2 = `bo-2-${unique}`;

    await AllureReporter.step('Ensure mutual friends', async () => {
      await FriendHelper.ensureMutualFriends(friendPageA, friendPageB, userNameA, userNameB);
    });

    const currentFactory = new ClanFactory();
    clanFactory = currentFactory;
    await AllureReporter.step(
      'User A creates clan, main voice channel, two idle breakout voice channels, and invites User B',
      async () => {
        await currentFactory.setupClan(
          ClanSetupHelper.createConfig({
            clanNamePrefix: 'BreakoutTest',
            suiteName: 'Voice Channel Breakout Rooms',
          }),
          pageA
        );
        await clanPageA.createNewChannel(ChannelType.VOICE, mainVoiceName);
        expect(await clanPageA.isNewChannelPresent(mainVoiceName)).toBe(true);

        await clanPageA.createNewChannel(ChannelType.VOICE, boRoom1);
        expect(await clanPageA.isNewChannelPresent(boRoom1)).toBe(true);

        await clanPageA.createNewChannel(ChannelType.VOICE, boRoom2);
        expect(await clanPageA.isNewChannelPresent(boRoom2)).toBe(true);

        await currentFactory.ensureMemberJoined(clanPageA, clanPageB, userNameB);
      }
    );

    await AllureReporter.step('Both users join the main voice channel', async () => {
      const joinedA = await clanPageA.joinVoiceChannel(mainVoiceName);
      expect(joinedA).toBe(true);

      const joinedB = await clanPageB.joinVoiceChannel(mainVoiceName);
      expect(joinedB).toBe(true);

      await expect(pageA.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
      await clanPageA.verifyVoiceParticipantVisible(userNameB);
    });

    const openBreakoutModal = async () => {
      const breakoutBtn = pageA.locator('#voice-breakout-btn');
      if (await breakoutBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await breakoutBtn.click();
      } else {
        const moreBtn = pageA
          .locator('[data-e2e*="control_bar"] button[aria-haspopup="menu"]')
          .first();
        await expect(moreBtn).toBeVisible({ timeout: 10000 });
        await moreBtn.click();
        const breakoutMenuItem = pageA
          .locator('[role="menu"] button, [role="menuitem"]')
          .filter({ hasText: /breakout/i })
          .first();
        await expect(breakoutMenuItem).toBeVisible({ timeout: 5000 });
        await breakoutMenuItem.click();
      }
    };

    await AllureReporter.step('Host creates and opens breakout rooms', async () => {
      await openBreakoutModal();

      const createBtn = pageA.getByRole('button', { name: /^Create$/i });
      await expect(createBtn).toBeVisible({ timeout: 5000 });
      await expect(createBtn).toBeEnabled({ timeout: 5000 });
      await createBtn.click();

      const openAllBtn = pageA.getByRole('button', { name: /^Open all rooms$/i });
      await expect(openAllBtn).toBeVisible({ timeout: 5000 });

      const assignBtn = pageA.getByRole('button', { name: /^Assign$/i }).first();
      if (await assignBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await assignBtn.click();
        const participantLabel = pageA.locator('label').filter({ hasText: userNameB }).first();
        await expect(participantLabel).toBeVisible({ timeout: 5000 });
        await participantLabel.click();
        await pageA.keyboard.press('Escape');
      }

      await expect(openAllBtn).toBeEnabled({ timeout: 5000 });
      await openAllBtn.click();
    });

    await AllureReporter.step(
      'Participant accepts breakout invite and enters assigned room',
      async () => {
        const joinBreakoutBtn = pageB.getByRole('button', { name: /^Join$/i });
        await expect(joinBreakoutBtn).toBeVisible({ timeout: 15000 });
        await joinBreakoutBtn.click();

        const returnBtn = pageB.locator('#voice-breakout-return-btn');
        await expect(returnBtn).toBeVisible({ timeout: 15000 });
      }
    );

    await AllureReporter.step(
      'Host closes breakout rooms and participant returns to main room',
      async () => {
        await openBreakoutModal();

        const closeBreakoutBtn = pageA
          .getByRole('button', { name: /^Close breakout rooms$/i })
          .filter({ hasText: /Close breakout rooms/i });
        await expect(closeBreakoutBtn).toBeVisible({ timeout: 5000 });
        await closeBreakoutBtn.click();

        const returnModalBtn = pageB
          .getByRole('button', { name: /^Return to main room$/i })
          .filter({ hasText: /Return to main room/i });
        if (await returnModalBtn.isVisible({ timeout: 10000 }).catch(() => false)) {
          await returnModalBtn.click();
        } else {
          const returnBarBtn = pageB.locator('#voice-breakout-return-btn');
          if (await returnBarBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
            await returnBarBtn.click({ force: true });
          }
        }

        await expect(pageB.locator('header strong').filter({ hasText: mainVoiceName })).toBeVisible(
          {
            timeout: 15000,
          }
        );
      }
    );
  });
});
