import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { MessagePage } from '@/pages/MessagePage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { FriendPage } from '@/pages/FriendPage';
import { FriendHelper } from '@/utils/friend.helper';
import { getUsernamesFromEmails } from '@/utils/dualTestHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { getImageHash, getImageId } from '@/utils/images';
import { joinUrlPaths } from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import generateRandomString from '@/utils/randomString';
import { FileSizeTestHelpers } from '@/utils/uploadFileHelpers';
import { expect, Locator, test } from '@playwright/test';

test.describe('User Profile - Avatar Visibility Across Direct Message Views', () => {
  let profileHash: string | null = null;
  let profileName: string | null = null;
  let profileId: string | null = null;
  const messageText = `message-text-${generateRandomString(10)}`;

  test.beforeAll(async ({ browser }) => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.USER_PROFILE,
      story: AllureConfig.Stories.PROFILE_SETUP,
      severity: AllureConfig.Severity.CRITICAL,
    });

    const context = await browser.newContext();
    const page = await context.newPage();

    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account6);

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL as string, ROUTES.DIRECT_FRIENDS));
    const profilePage = new ProfilePage(page);
    const messagePage = new MessagePage(page);

    await AllureReporter.step('Open user settings profile', async () => {
      await profilePage.openUserSettingProfile();
    });

    const fileSizeHelpers = new FileSizeTestHelpers(page);
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });

    await AllureReporter.addDescription(`
      **Test Objective:** Verify that the "Update Avatar" button is visible in the user profile section.
      
      **Test Steps:**
      1. Navigate to user profile settings
      2. Locate the update avatar button
      3. Verify the button is visible and accessible
      
      **Expected Result:** The "Update Avatar" button should be visible and accessible to the user.
    `);

    await AllureReporter.step('Navigate to profile tab', async () => {
      await profilePage.openProfileTab();
    });

    await AllureReporter.step('Navigate to user profile tab', async () => {
      await profilePage.openUserProfileTab();
    });

    const smallAvatarPath = await fileSizeHelpers.createFileWithSize(
      'small_avatar',
      100 * 1024,
      'jpg'
    );

    await fileSizeHelpers.uploadFileDefault(smallAvatarPath);
    await profilePage.applyImageAvatar();
    await profilePage.saveChangesUserProfile();

    const profileAvatar: Locator = await profilePage.getUserProfileAvatar();
    await expect(profileAvatar).toBeVisible({ timeout: 5000 });
    const profileSrc = await profileAvatar.getAttribute('src');
    profileHash = await getImageHash(profileSrc || '');
    profileName = await profilePage.getProfileName();
    profileId = getImageId(profileSrc || '');
    console.log('[UserProfile beforeAll] Profile avatar:', {
      profileSrc,
      profileId,
    });

    await fileSizeHelpers.cleanupFiles();
    await context.close();
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.describe('Owner Account - Avatar Visibility Across Direct Message Views', () => {
    test.beforeEach(async ({ page }) => {
      const credentials = await AuthHelper.setupAuthWithEmailPassword(
        page,
        AccountCredentials.account6
      );
      await AuthHelper.prepareBeforeTest(
        page,
        joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL as string, ROUTES.DIRECT_FRIENDS),
        credentials
      );
    });
  });

  test.describe('Friend Account - Avatar Visibility Across Direct Message Views', () => {
    test.beforeAll(async ({ browser }) => {
      const friendsUrl = joinUrlPaths(
        WEBSITE_CONFIGS.MEZON.baseURL as string,
        ROUTES.DIRECT_FRIENDS
      );
      const [userNameA, userNameB] = getUsernamesFromEmails([
        AccountCredentials.account1.email,
        AccountCredentials.account6.email,
      ]);
      if (userNameA === userNameB) return;
      const ctxA = await browser.newContext();
      const ctxB = await browser.newContext();
      try {
        const pageA = await ctxA.newPage();
        const pageB = await ctxB.newPage();
        await Promise.all([
          AuthHelper.setupAuthWithEmailPassword(pageA, AccountCredentials.account1, friendsUrl),
          AuthHelper.setupAuthWithEmailPassword(pageB, AccountCredentials.account6, friendsUrl),
        ]);
        await FriendHelper.ensureMutualFriends(
          new FriendPage(pageA),
          new FriendPage(pageB),
          userNameA,
          userNameB
        );
        await new FriendPage(pageB).createDM(userNameA);
        await new MessageTestHelpers(pageB).sendTextMessage(messageText);
      } finally {
        await Promise.allSettled([ctxA.close(), ctxB.close()]);
      }
    });

    test.beforeEach(async ({ page }) => {
      const credentials = await AuthHelper.setupAuthWithEmailPassword(
        page,
        AccountCredentials.account1
      );
      await AuthHelper.prepareBeforeTest(
        page,
        joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL as string, ROUTES.DIRECT_FRIENDS),
        credentials
      );
    });

    test('TC05: Direct Message _ Dual Chat _ Short Profile (click on display name)', async ({
      page,
    }) => {
      await AllureReporter.addWorkItemLinks({
        parrent_issue: '63364',
      });

      const profilePage = new ProfilePage(page);
      const messagePage = new MessagePage(page);
      await profilePage.navigate(ROUTES.DIRECT_FRIENDS);
      await messagePage.createDMWithFriendName(profileName || '');
      const messageItemWithProfileName = new MessageTestHelpers(page)
        .getMessageItemLocator(messageText)
        .last();
      const displayName = messageItemWithProfileName.locator(
        generateE2eSelector('base_profile.display_name')
      );
      await displayName.click();

      const accountAvatar = await profilePage.getUserProfileAvatar();
      await expect(accountAvatar).toBeVisible({ timeout: 5000 });
      const accountSrc = await accountAvatar.getAttribute('src');
      const accountHash = await getImageHash(accountSrc || '');

      expect(profileHash).not.toBeNull();
      expect(accountHash).not.toBeNull();

      expect(profileHash).toEqual(accountHash);
    });

    test('TC06: Direct Message _ Dual Chat _ Short Profile (click on mention)', async ({
      page,
    }) => {
      await AllureReporter.addWorkItemLinks({
        parrent_issue: '63364',
      });

      const profilePage = new ProfilePage(page);
      const messagePage = new MessagePage(page);
      const messageHelper = new MessageTestHelpers(page);
      await profilePage.navigate(ROUTES.DIRECT_FRIENDS);
      await messagePage.createDMWithFriendName(profileName || '');
      await messageHelper.mentionUserAndSend(`@${profileName}`, [profileName || '']);
      await page.reload();

      const mentionItem = messageHelper
        .getMessageItemLocator(`@${profileName}`)
        .last()
        .locator(generateE2eSelector('chat.channel_message.mention_user'));

      await expect(mentionItem).toBeVisible({ timeout: 10000 });
      await mentionItem.click();

      const shortProfile = page.locator('div.fixed.z-50');
      await expect(shortProfile).toBeVisible({ timeout: 10000 });

      const accountAvatar = shortProfile.locator(
        `${generateE2eSelector('user_setting.profile.user_profile.preview.avatar')} ${generateE2eSelector('avatar.image')}`
      );
      await expect(accountAvatar).toBeVisible({ timeout: 10000 });
      const accountSrc = await accountAvatar.getAttribute('src');
      const avatarId = getImageId(accountSrc);
      expect(profileId).not.toBeNull();
      expect(avatarId).not.toBeNull();

      expect(profileId).toEqual(avatarId);
    });

    test('TC07: Direct Message _ Dual Chat _ Side Profile', async ({ page }) => {
      await AllureReporter.addWorkItemLinks({
        parrent_issue: '63364',
      });

      const profilePage = new ProfilePage(page);
      const messagePage = new MessagePage(page);
      await profilePage.navigate(ROUTES.DIRECT_FRIENDS);
      await messagePage.createDMWithFriendName(profileName || '');
      await messagePage.openUserProfile();
      const accountAvatar = await profilePage.getUserProfileAvatar();
      await expect(accountAvatar).toBeVisible({ timeout: 5000 });
      const accountSrc = await accountAvatar.getAttribute('src');
      const accountHash = await getImageHash(accountSrc || '');

      expect(profileHash).not.toBeNull();
      expect(accountHash).not.toBeNull();

      expect(profileHash).toEqual(accountHash);
    });

    test('TC08: Direct Message _ Dual Chat _ Pinned Message list', async ({ page }) => {
      await AllureReporter.addWorkItemLinks({
        parrent_issue: '63364',
      });

      const profilePage = new ProfilePage(page);
      const messagePage = new MessagePage(page);
      await profilePage.navigate(ROUTES.DIRECT_FRIENDS);
      await messagePage.createDMWithFriendName(profileName || '');
      const messageItemWithProfileName = new MessageTestHelpers(page)
        .getMessageItemLocator(messageText)
        .last();
      await messagePage.pinSpecificMessage(messageItemWithProfileName);
      const messageHelper = new MessageTestHelpers(page);
      await messageHelper.openPinnedMessagesModal();
      const pinnedMessage = page
        .locator(generateE2eSelector('common.pin_message'))
        .filter({ hasText: messageText });
      const accountAvatar = pinnedMessage.locator(generateE2eSelector('avatar.image'));
      await expect(accountAvatar).toBeVisible({ timeout: 5000 });
      let accountHash: string | null = null;
      await expect
        .poll(
          async () => {
            const src = (await accountAvatar.getAttribute('src')) || '';
            if (!src || src.startsWith('blob:') || src.startsWith('data:')) return null;
            accountHash = await getImageHash(src);
            return accountHash;
          },
          { timeout: 15000, intervals: [500, 1000] }
        )
        .not.toBeNull();

      expect(profileHash).not.toBeNull();
      expect(accountHash).not.toBeNull();

      expect(profileHash).toEqual(accountHash);
    });
  });
});
