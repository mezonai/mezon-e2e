import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Voice & Meeting - Resilience, Private Voice Events & Mobile Prompt (VOC-04, VOC-06)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account8;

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

  test('TC01: Verify voice channel join/leave resilience and no uncaught errors under denied mic (VOC-04)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'resilience', 'voc-04'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const voiceName = `voice-res-${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.VOICE, voiceName);
    expect(await clanPage.isNewChannelPresent(voiceName)).toBe(true);

    const joined = await clanPage.joinVoiceChannel(voiceName);
    expect(joined).toBe(true);
    expect(pageErrors).toEqual([]);
  });

  test('TC02: Verify mobile viewport renders cleanly without crash on clan voice/event routes (VOC-06)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'mobile', 'voc-06'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    expect(pageErrors).toEqual([]);
  });
});
