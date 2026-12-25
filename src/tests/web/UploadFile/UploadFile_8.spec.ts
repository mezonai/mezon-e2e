import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanSettingsPage } from '@/pages/ClanSettingsPage';
import { ChannelStatus, ChannelType } from '@/types/clan-page.types';
import { getUsernamesFromEmails } from '@/utils/dualTestHelper';
import { ROUTES } from '@/selectors';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { FileSizeTestHelpers, UploadType } from '@/utils/uploadFileHelpers';
import { expect, test } from '@playwright/test';

test.describe('File Uploads - Voice Stickers', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account9;
  let fileSizeHelpers: FileSizeTestHelpers;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await clanFactory.setupClan(ClanSetupHelper.configs.uploadFile2, page);
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), auth);
    fileSizeHelpers = new FileSizeTestHelpers(page);
  });

  test.afterEach(async ({ page }) => AuthHelper.logout(page));

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), auth);
    await clanFactory.cleanupClan(page);
    await fileSizeHelpers?.cleanupFiles();
    await AuthHelper.logout(page);
    await context.close();
  });

  const addTestMetadata = async (action: string) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.CRITICAL,
    });
    await AllureReporter.addLabels({ tag: ['upload-file', 'voice-sticker', action, 'local'] });
  };

  const uploadVoiceSticker = async (
    clanPage: ClanPage,
    clanSettingsPage: ClanSettingsPage,
    voiceStickerName: string
  ) => {
    const audioPath = await fileSizeHelpers.createFileWithSize(
      `voice-sticker-${Date.now().toString(36)}`,
      100 * 1024,
      'wav'
    );
    await clanPage.openClanSettings();
    await clanSettingsPage.clickSettingClanSection('Sound Effect');
    await clanSettingsPage.clickUploadVoiceStickers();
    const result = await fileSizeHelpers.uploadByTypeAndVerify(
      audioPath,
      UploadType.VOICE_STICKER,
      true
    );
    expect(result.success).toBe(true);
    await clanSettingsPage.nameAndSaveVoiceSticker(voiceStickerName);
  };

  test('Upload a custom voice sticker', async ({ page }) => {
    await addTestMetadata('upload');
    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    const voiceStickerName = `VoiceUpload${Date.now().toString(36).slice(-5)}`;

    await uploadVoiceSticker(clanPage, clanSettingsPage, voiceStickerName);
    await clanPage.closeSettingsClanIfOpen();
  });

  test('Edit a custom voice sticker', async ({ page }) => {
    await addTestMetadata('edit');
    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    const suffix = Date.now().toString(36).slice(-5);
    const originalName = `VoiceOriginal${suffix}`;
    const editedName = `VoiceEdited${suffix}`;

    await uploadVoiceSticker(clanPage, clanSettingsPage, originalName);
    await clanSettingsPage.editVoiceStickerName(originalName, editedName);
    await clanPage.closeSettingsClanIfOpen();
  });

  test('Delete a custom voice sticker', async ({ page }) => {
    await addTestMetadata('delete');
    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    const voiceStickerName = `VoiceDelete${Date.now().toString(36).slice(-5)}`;

    await uploadVoiceSticker(clanPage, clanSettingsPage, voiceStickerName);
    await clanSettingsPage.deleteVoiceSticker(voiceStickerName);
    await expect(page.locator('.Toastify__toast--success').last()).toBeVisible({ timeout: 5000 });
    await clanPage.closeSettingsClanIfOpen();
  });

  test('a deleted voice sticker is unavailable in another member’s voice soundboard', async ({
    page,
    browser,
  }) => {
    const memberCredentials = AccountCredentials.accountKien1;
    const memberUsername = getUsernamesFromEmails([memberCredentials.email])[0];
    const memberContext = await browser.newContext({ permissions: ['camera', 'microphone'] });
    const memberPage = await memberContext.newPage();

    try {
      const memberAuth = await AuthHelper.setupAuthWithEmailPassword(memberPage, memberCredentials);
      await AuthHelper.prepareBeforeTest(
        memberPage,
        joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS),
        memberAuth
      );
      const clanPage = new ClanPage(page);
      const memberClanPage = new ClanPage(memberPage);
      const clanSettingsPage = new ClanSettingsPage(page);
      await clanFactory.ensureMemberJoined(clanPage, memberClanPage, memberUsername);

      const voiceStickerName = `VoiceShared${Date.now().toString(36).slice(-5)}`;
      await uploadVoiceSticker(clanPage, clanSettingsPage, voiceStickerName);
      await clanPage.closeSettingsClanIfOpen();

      const channelName = `sound-${Date.now().toString(36)}`;
      await clanPage.createNewChannel(ChannelType.VOICE, channelName, ChannelStatus.PUBLIC);

      const openSoundboard = async () => {
        await memberPage.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });
        const voiceChannel = memberPage
          .locator('a[href*="/channels/"]')
          .filter({ hasText: channelName })
          .first();
        await expect(voiceChannel).toBeVisible({ timeout: 10000 });
        expect(await memberClanPage.joinVoiceChannel(channelName)).toBe(true);
        await expect(memberPage.locator('[data-e2e*="control_bar"]')).toBeVisible({
          timeout: 20000,
        });
        const inlineSoundboard = memberPage.locator('svg[class*="soundboard"]').last();
        if (await inlineSoundboard.isVisible({ timeout: 2000 }).catch(() => false)) {
          await inlineSoundboard.click();
        } else {
          const moreBtn = memberPage
            .locator('[data-e2e*="control_bar"] button[aria-haspopup="menu"]')
            .first();
          await expect(moreBtn).toBeVisible({ timeout: 10000 });
          await moreBtn.click();
          const soundboardMenuItem = memberPage
            .locator('[role="menu"] button, [role="menuitem"]')
            .filter({ hasText: /soundboard/i })
            .first();
          await expect(soundboardMenuItem).toBeVisible({ timeout: 5000 });
          await soundboardMenuItem.click();
        }
      };

      await openSoundboard();
      await expect(memberPage.getByText(voiceStickerName, { exact: true })).toBeVisible({
        timeout: 10000,
      });

      await clanPage.openClanSettings();
      await clanSettingsPage.clickSettingClanSection('Sound Effect');
      await clanSettingsPage.deleteVoiceSticker(voiceStickerName);
      await expect(page.locator('.Toastify__toast--success').last()).toBeVisible({ timeout: 5000 });

      await memberClanPage.leaveVoiceChannel(channelName).catch(() => false);
      await openSoundboard();
      await expect(memberPage.getByText(voiceStickerName, { exact: true })).toHaveCount(0);
    } finally {
      await AuthHelper.logout(memberPage).catch(() => {});
      await memberContext.close();
    }
  });
});
