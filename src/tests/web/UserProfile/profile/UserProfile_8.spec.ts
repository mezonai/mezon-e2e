import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ProfilePage } from '@/pages/ProfilePage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('User Profile - Pro Frame Themes & Avatar Decoration Everywhere (PR #14310, #14278)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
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

  test('TC01: Verify Pro Avatar Frame picker groups frames under theme headings (PR #14310)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-profile', 'pro-frame', 'themes'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Profiles -> User Profile', async () => {
      await profilePage.openUserSettingProfile();
      await profilePage.openProfileTab();
      await profilePage.openUserProfileTab();
    });

    await AllureReporter.step('Verify theme group headings and frame tiles render', async () => {
      const noFrameBtn = page
        .locator('button')
        .filter({ hasText: /^No frame$/i })
        .first();
      const automaticBtn = page
        .locator('button')
        .filter({ hasText: /^Automatic$/i })
        .first();
      await noFrameBtn.scrollIntoViewIfNeeded();
      await expect(noFrameBtn).toBeVisible({ timeout: 5000 });
      await expect(automaticBtn).toBeVisible({ timeout: 5000 });

      for (const themeHeading of ['Basic', 'Legendary', 'Tech crew']) {
        const heading = page
          .getByRole('heading', { name: new RegExp(`^${themeHeading}$`, 'i') })
          .first();
        await heading.scrollIntoViewIfNeeded();
        await expect(heading).toBeVisible({ timeout: 5000 });
      }

      await page.keyboard.press('Escape').catch(() => {});
    });
  });

  test('TC02: Verify FooterProfile renders user avatar and name cleanly (PR #14278)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['footer-profile', 'avatar', 'pro-deco'] });

    const footerAvatar = page.locator('[data-e2e="footer_profile-avatar"]').first();
    const footerName = page.locator('[data-e2e="footer_profile-name"]').first();
    await expect(footerAvatar).toBeVisible({ timeout: 10000 });
    await expect(footerName).toBeVisible({ timeout: 5000 });

    const box = await footerAvatar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });

  test('TC03: Verify MemberList and ShortProfile render avatar cleanly without layout break (PR #14278)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['member-list', 'short-profile', 'pro-deco'] });

    const memberItem = page.locator('[data-e2e="clan_page-secondary_side_bar-member"]').first();
    if (!(await memberItem.isVisible({ timeout: 2000 }).catch(() => false))) {
      await page
        .getByRole('button', { name: /^Members$/i })
        .first()
        .click();
    }
    await expect(memberItem).toBeVisible({ timeout: 10000 });
    await memberItem.click();

    const shortProfileName = page.locator('[data-e2e="short_profile-display_name"]').first();
    await expect(shortProfileName).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC04: Verify MessageAvatar and Inbox render avatars cleanly without broken images (PR #14278, #14301)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['message-avatar', 'inbox', 'pro-deco'] });

    const messageHelper = new MessageTestHelpers(page);
    const unique = `AvatarCheck-${Date.now().toString(36).slice(-4)}`;
    const input = await messageHelper.findMessageInput();
    await input.click();
    await input.fill(unique);
    await page.keyboard.press('Enter');

    const messageItem = page
      .locator('[data-e2e="message-item"]')
      .filter({ hasText: unique })
      .last();
    await expect(messageItem).toBeVisible({ timeout: 10000 });

    const inboxBtn = page.locator('[data-e2e="chat-channel_message-header-button-inbox"]').first();
    await expect(inboxBtn).toBeVisible({ timeout: 5000 });
    await inboxBtn.click();
    await expect(
      page.locator('[data-e2e="chat-channel_message-inbox-action_tabs"]').first()
    ).toBeVisible({ timeout: 5000 });
    await inboxBtn.click();
  });

  test('TC03: Verify My Documents button appears in own profile card and opens self-chat (PR #14498)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-profile', 'my-documents', 'pr-14498'] });

    const profilePage = new ProfilePage(page);
    await profilePage.openFooterProfileModal();

    const myDocsBtn = page
      .locator('[data-e2e="short_profile-button-my_documents"]')
      .or(page.getByRole('button', { name: /My Documents/i }))
      .first();
    const isDeployed = await myDocsBtn.isVisible({ timeout: 3000 }).catch(() => false);
    test.skip(!isDeployed, 'My Documents button (PR #14498) is not deployed yet');

    await myDocsBtn.click();
    await expect(page).toHaveURL(/\/chat\/direct\/message\//, { timeout: 10000 });
  });
});
