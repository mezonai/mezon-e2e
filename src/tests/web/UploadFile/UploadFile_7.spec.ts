import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanSettingsPage } from '@/pages/ClanSettingsPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { FileSizeTestHelpers, UploadType } from '@/utils/uploadFileHelpers';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { getUsernamesFromEmails } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('File Uploads - Edit and Delete Emoji and Image Stickers', () => {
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
    await fileSizeHelpers.cleanupFiles();
    await AuthHelper.logout(page);
    await context.close();
  });

  const addTestMetadata = async (assetType: 'emoji' | 'image-sticker', action: string) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.CRITICAL,
    });
    await AllureReporter.addLabels({ tag: ['upload-file', assetType, action, 'local'] });
  };

  const uploadEmoji = async (
    clanPage: ClanPage,
    clanSettingsPage: ClanSettingsPage,
    emojiName: string
  ) => {
    const filePath = await fileSizeHelpers.createFileWithSize(
      `emoji-${Date.now().toString(36)}`,
      100 * 1024,
      'png'
    );
    await clanPage.openClanSettings();
    await clanSettingsPage.clickSettingClanSection('Emoji');
    await clanSettingsPage.clickUploadEmoji();
    const result = await fileSizeHelpers.uploadByTypeAndVerify(filePath, UploadType.STICKER, true);
    expect(result.success).toBe(true);
    await clanSettingsPage.nameAndSaveEmoji(emojiName);
  };

  const uploadImageSticker = async (
    clanPage: ClanPage,
    clanSettingsPage: ClanSettingsPage,
    stickerName: string
  ) => {
    const filePath = await fileSizeHelpers.createFileWithSize(
      `sticker-${Date.now().toString(36)}`,
      100 * 1024,
      'png'
    );
    await clanPage.openClanSettings();
    await clanSettingsPage.clickSettingClanSection('Image Stickers');
    await clanSettingsPage.clickUploadImageSticker();
    const result = await fileSizeHelpers.uploadByTypeAndVerify(filePath, UploadType.STICKER, true);
    expect(result.success).toBe(true);
    await clanSettingsPage.nameAndSaveImageSticker(stickerName);
  };

  const readClanStickerCountFromPicker = async (
    targetPage: import('@playwright/test').Page,
    allowEmpty = false
  ) => {
    await targetPage.locator(generateE2eSelector('mention.button.sticker')).click();
    const clanCategory = targetPage
      .getByRole('button')
      .filter({ hasText: clanFactory.getClanName() })
      .last();
    if (allowEmpty && !(await clanCategory.isVisible({ timeout: 8000 }).catch(() => false))) {
      await targetPage.keyboard.press('Escape');
      return 0;
    }
    await expect(clanCategory).toBeVisible({ timeout: 10000 });
    const stickers = targetPage.locator('img[alt="sticker"]');
    if (
      !(await stickers
        .first()
        .isVisible({ timeout: 2000 })
        .catch(() => false))
    ) {
      await clanCategory.click();
    }
    if (
      allowEmpty &&
      !(await stickers
        .first()
        .isVisible({ timeout: 6000 })
        .catch(() => false))
    ) {
      await targetPage.keyboard.press('Escape');
      return 0;
    }
    await expect(stickers.first()).toBeVisible({ timeout: 10000 });
    const count = await stickers.count();
    await targetPage.keyboard.press('Escape');
    return count;
  };

  test('Edit a custom emoji', async ({ page }) => {
    await addTestMetadata('emoji', 'edit');
    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    const suffix = Date.now().toString(36).slice(-5);
    const originalName = `EmojiOriginal${suffix}`;
    const editedName = `EmojiEdited${suffix}`;

    await uploadEmoji(clanPage, clanSettingsPage, originalName);
    await clanSettingsPage.editEmojiName(originalName, editedName);
    await clanPage.closeSettingsClanIfOpen();
  });

  test('Delete a custom emoji', async ({ page }) => {
    await addTestMetadata('emoji', 'delete');
    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    const emojiName = `EmojiDelete${Date.now().toString(36).slice(-5)}`;

    await uploadEmoji(clanPage, clanSettingsPage, emojiName);
    await clanSettingsPage.deleteEmoji(emojiName);
    await expect(page.locator('.Toastify__toast--success').last()).toBeVisible({ timeout: 5000 });
    await clanPage.closeSettingsClanIfOpen();
    await page.locator(generateE2eSelector('mention.button.emoji')).click();
    await expect(page.locator(`.emoji-button img[alt*="${emojiName}"]`)).toHaveCount(0);
  });

  test('Edit a custom image sticker', async ({ page }) => {
    await addTestMetadata('image-sticker', 'edit');
    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    const suffix = Date.now().toString(36).slice(-5);
    const originalName = `StickerOriginal${suffix}`;
    const editedName = `StickerEdited${suffix}`;

    await uploadImageSticker(clanPage, clanSettingsPage, originalName);
    await clanSettingsPage.editImageStickerName(originalName, editedName);
    await clanPage.closeSettingsClanIfOpen();
  });

  test('Delete a custom image sticker', async ({ page }) => {
    await addTestMetadata('image-sticker', 'delete');
    const clanPage = new ClanPage(page);
    const clanSettingsPage = new ClanSettingsPage(page);
    const stickerName = `StickerDelete${Date.now().toString(36).slice(-5)}`;

    await uploadImageSticker(clanPage, clanSettingsPage, stickerName);
    await clanPage.closeSettingsClanIfOpen();
    const countBeforeDelete = await readClanStickerCountFromPicker(page);
    await clanPage.openClanSettings();
    await clanSettingsPage.clickSettingClanSection('Image Stickers');
    await clanSettingsPage.deleteImageSticker(stickerName);
    await expect(page.locator('.Toastify__toast--success').last()).toBeVisible({ timeout: 5000 });
    await clanPage.closeSettingsClanIfOpen();
    await page.locator(generateE2eSelector('mention.button.sticker')).click();
    const clanCategory = page
      .getByRole('button')
      .filter({ hasText: clanFactory.getClanName() })
      .last();
    if (await clanCategory.isVisible({ timeout: 5000 }).catch(() => false)) {
      await clanCategory.click();
      await expect(page.locator('img[alt="sticker"]')).toHaveCount(countBeforeDelete - 1, {
        timeout: 10000,
      });
    } else {
      await expect(clanCategory).toBeHidden();
    }
    await page.keyboard.press('Escape');
  });

  test('a deleted custom emoji disappears from another clan member’s picker', async ({
    page,
    browser,
  }) => {
    const memberCredentials = AccountCredentials.accountKien1;
    const memberUsername = getUsernamesFromEmails([memberCredentials.email])[0];
    const memberContext = await browser.newContext();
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

      const emojiName = `EmojiShared${Date.now().toString(36).slice(-5)}`;
      await uploadEmoji(clanPage, clanSettingsPage, emojiName);
      await clanPage.closeSettingsClanIfOpen();

      await memberPage.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });
      await memberClanPage.closeAllModals();
      await memberPage.locator(generateE2eSelector('mention.button.emoji')).click();
      const emojiInPicker = memberPage.locator(`.emoji-button img[alt*="${emojiName}"]`);
      await expect(emojiInPicker).toBeVisible({ timeout: 15000 });

      await clanPage.openClanSettings();
      await clanSettingsPage.clickSettingClanSection('Emoji');
      await clanSettingsPage.deleteEmoji(emojiName);
      await expect(page.locator('.Toastify__toast--success').last()).toBeVisible({ timeout: 5000 });

      await memberPage.reload({ waitUntil: 'domcontentloaded' });
      await memberClanPage.closeAllModals();
      await memberPage.locator(generateE2eSelector('mention.button.emoji')).click();
      await expect(memberPage.locator(`.emoji-button img[alt*="${emojiName}"]`)).toHaveCount(0);
    } finally {
      await AuthHelper.logout(memberPage).catch(() => {});
      await memberContext.close();
    }
  });

  test('deleting an image sticker removes it from the other member’s clan sticker picker', async ({
    page,
    browser,
  }) => {
    const memberCredentials = AccountCredentials.accountKien1;
    const memberUsername = getUsernamesFromEmails([memberCredentials.email])[0];
    const memberContext = await browser.newContext();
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

      const stickerName = `StickerShared${Date.now().toString(36).slice(-5)}`;
      await uploadImageSticker(clanPage, clanSettingsPage, stickerName);
      await clanPage.closeSettingsClanIfOpen();

      const openPickerAndReadClanStickerCount = async (allowEmpty = false) => {
        await memberPage.goto(clanFactory.getClanUrl(), { waitUntil: 'domcontentloaded' });
        await memberClanPage.closeAllModals();
        return readClanStickerCountFromPicker(memberPage, allowEmpty);
      };

      const countBeforeDelete = await openPickerAndReadClanStickerCount();
      expect(countBeforeDelete).toBeGreaterThan(0);

      await clanPage.openClanSettings();
      await clanSettingsPage.clickSettingClanSection('Image Stickers');
      await clanSettingsPage.deleteImageSticker(stickerName);
      await expect(page.locator('.Toastify__toast--success').last()).toBeVisible({ timeout: 5000 });

      const countAfterDelete = await openPickerAndReadClanStickerCount(true);
      expect(countAfterDelete).toBe(countBeforeDelete - 1);
    } finally {
      await AuthHelper.logout(memberPage).catch(() => {});
      await memberContext.close();
    }
  });
});
