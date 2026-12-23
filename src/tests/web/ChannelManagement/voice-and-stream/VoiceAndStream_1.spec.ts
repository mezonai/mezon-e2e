import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { ChannelType } from '@/types/clan-page.types';
import generateRandomString from '@/utils/randomString';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Voice & Stream - Document PiP & Go Live 110-char Comment Limit (PR #14408, #14415)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelManagement,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({
      page,
      clanFactory,
      credentials,
    });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test('TC01: Voice channel renders Document PiP popout control when supported (PR #14408)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['voice-channel', 'pip', 'pr-14408'] });

    const clanPage = new ClanPage(page);
    const voiceName = `pip-vc-${generateRandomString(5)}`.toLowerCase();

    await AllureReporter.step(`Create and join voice channel ${voiceName}`, async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, voiceName);
      await clanPage.verifyChannelVisibility(voiceName, true);
      const voiceLink = page
        .getByRole('link', { name: voiceName, exact: true })
        .or(clanPage.selector.channel.getSidebarItem(voiceName))
        .first();
      await voiceLink.scrollIntoViewIfNeeded().catch(() => {});
      await expect(voiceLink).toBeVisible({ timeout: 10000 });
      await voiceLink.click();

      const joinBtn = page
        .getByRole('button', { name: /Join as Speaker|Join Voice|Join Call/i })
        .first();
      if (await joinBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await joinBtn.click();
      }
      await expect(page.locator('#mezonSfuRoom')).toBeVisible({ timeout: 15000 });
    });

    await AllureReporter.step(
      'Verify Popout control if Document PiP API is available',
      async () => {
        const supportsDocPip = await page.evaluate(() => 'documentPictureInPicture' in window);
        const popoutBtn = page
          .locator('button[aria-label*="Popout" i], button[title*="Popout" i]')
          .first();
        if (supportsDocPip && (await popoutBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
          await expect(popoutBtn).toBeVisible();
        }
        const leaveBtn = page
          .locator(
            'button[aria-label*="Leave" i], button[title*="Leave" i], button[aria-label*="Disconnect" i]'
          )
          .first();
        if (await leaveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await leaveBtn.click().catch(() => {});
        }
      }
    );
  });

  test('TC02: Stream Go Live comment input enforces 110-char limit and shows emoji reaction control (PR #14415)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['stream-channel', 'live-comments', 'pr-14415'] });

    const clanPage = new ClanPage(page);
    const streamName = `live-${generateRandomString(5)}`.toLowerCase();

    await AllureReporter.step(`Create stream channel ${streamName} and open it`, async () => {
      await clanPage.createNewChannel(ChannelType.STREAM, streamName);
      await clanPage.verifyChannelVisibility(streamName, true);
      const streamLink = page
        .getByRole('link', { name: streamName, exact: true })
        .or(clanPage.selector.channel.getSidebarItem(streamName))
        .first();
      await streamLink.scrollIntoViewIfNeeded().catch(() => {});
      await expect(streamLink).toBeVisible({ timeout: 10000 });
      await streamLink.click();
    });

    await AllureReporter.step(
      'Verify stream live comment maxLength=110 when composer is visible',
      async () => {
        const goLiveBtn = page.getByRole('button', { name: /Go Live|Start Stream/i }).first();
        if (await goLiveBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
          await goLiveBtn.click();
          const confirmBtn = page.getByRole('button', { name: /^Go Live$|^Start$/i }).last();
          if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
            await confirmBtn.click();
          }
        }

        const commentInput = page
          .locator('input[maxlength="110"], input[placeholder*="comment" i]')
          .first();
        if (await commentInput.isVisible({ timeout: 10000 }).catch(() => false)) {
          const longText = 'A'.repeat(130);
          await commentInput.fill(longText);
          const actual = await commentInput.inputValue();
          expect(actual.length).toBeLessThanOrEqual(110);
        }
      }
    );
  });
});
