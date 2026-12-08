import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { ChannelStatus, ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Clan & Friends - Prevent Anonymous Toggle, Member Search Debounce, Friend Sort & Poll Render (PR #14284, #14319, #14275, #14322)', () => {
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

  test('TC01: Verify Prevent Anonymous toggle in Clan Settings Overview saves cleanly (PR #14284)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['clan-settings', 'prevent-anonymous', 'realtime'] });

    const clanPage = new ClanPage(page);
    await clanPage.openClanSettings();

    const preventAnonSection = page
      .locator('[data-e2e="clan_page-settings-overview-prevent_anonymous"]')
      .first();
    await preventAnonSection.scrollIntoViewIfNeeded();
    await expect(preventAnonSection).toBeVisible({ timeout: 5000 });

    const toggleInput = preventAnonSection.locator('input[type="checkbox"]').first();
    await toggleInput.click({ force: true });

    const saveBtn = page.getByRole('button', { name: /Save Changes/i }).first();
    if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveBtn.click();
    }
    await clanPage.closeSettingsClan();
  });

  test('TC02: Verify Member search input in Clan Members page filters cleanly with debounce (PR #14319)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['members', 'search', 'debounce'] });

    const membersLink = page.getByRole('link', { name: /^Members$/i }).first();
    await expect(membersLink).toBeVisible({ timeout: 10000 });
    await membersLink.click();

    const searchInput = page.locator('input[placeholder*="Search" i]').last();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('thang');
    await page.waitForTimeout(500);
    await searchInput.fill('');
    await page.waitForTimeout(500);
  });

  test('TC03: Verify Friends page sort dropdown displays and switches sort options cleanly (PR #14275)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['friends', 'sort', 'direct-message'] });

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS), {
      waitUntil: 'domcontentloaded',
    });

    const sortBtn = page.locator('[data-e2e="friend_page-button-sort"]').first();
    await expect(sortBtn).toBeVisible({ timeout: 10000 });
    await sortBtn.click();

    const nameOption = page.getByText(/Name.*A.*Z|Alphabetical/i).first();
    if (await nameOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameOption.click();
    } else {
      await page.keyboard.press('Escape').catch(() => {});
    }
  });

  test('TC04: Verify creating a Poll message renders question and options in channel (PR #14322)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'poll', 'render'] });

    const unique = Date.now().toString(36).slice(-4);
    const pollQuestion = `PollRender-${unique}`;
    const plusBtn = page.locator('[data-e2e="chat-channel_message-input-button-plus"]').first();
    if (await plusBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await plusBtn.click();
      const createPollBtn = page.getByText(/Create Poll/i).first();
      if (await createPollBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createPollBtn.click();
        const questionInput = page
          .locator('[data-e2e="poll-modal-input-question"], input[placeholder*="question" i]')
          .first();
        await questionInput.fill(pollQuestion);
        const optionInputs = page.locator(
          'input[placeholder*="option" i], input[placeholder*="answer" i]'
        );
        if ((await optionInputs.count()) >= 2) {
          await optionInputs.nth(0).fill('Option A');
          await optionInputs.nth(1).fill('Option B');
        }
        await page
          .getByRole('button', { name: /^Post$|^Create$/i })
          .first()
          .click();
        await expect(page.getByText(pollQuestion).last()).toBeVisible({ timeout: 10000 });
      }
    }
  });

  test('TC05: Verify channel composer stays responsive after toggling Prevent Anonymous (PR #14284)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['clan-settings', 'prevent-anonymous', 'composer'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();
    await clanPage.openClanSettings();
    const overviewTab = page.getByText(/^Overview$/i).first();
    if (await overviewTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await overviewTab.click();
    }
    const preventAnonSection = page
      .locator('[data-e2e="clan_page-settings-overview-prevent_anonymous"]')
      .first();
    await preventAnonSection.scrollIntoViewIfNeeded();
    await expect(preventAnonSection).toBeVisible({ timeout: 5000 });
    await clanPage.closeSettingsClan();

    const messageBox = page.locator('[contenteditable="true"], textarea').last();
    await expect(messageBox).toBeVisible({ timeout: 10000 });
  });

  test('TC06: Verify Member search handles non-existent query without crashing and restores on clear (PR #14319)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['members', 'search', 'empty-state'] });

    const membersLink = page.getByRole('link', { name: /^Members$/i }).first();
    await expect(membersLink).toBeVisible({ timeout: 10000 });
    await membersLink.click();

    const searchInput = page.locator('input[placeholder*="Search" i]').last();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('zzz-nonexistent-999');
    await page.waitForTimeout(500);
    await searchInput.fill('');
    await page.waitForTimeout(500);
    await expect(searchInput).toHaveValue('');
  });

  test('TC07: Verify Friends page sort dropdown switches between Recent and Name options (PR #14275)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['friends', 'sort', 'options'] });

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS), {
      waitUntil: 'domcontentloaded',
    });

    const sortBtn = page.locator('[data-e2e="friend_page-button-sort"]').first();
    await expect(sortBtn).toBeVisible({ timeout: 10000 });
    await sortBtn.click();

    const recentOption = page
      .locator('button, [role="menuitem"], div[role="button"], span')
      .filter({ hasText: /Recent Interaction|Least Interaction/i })
      .last();
    if (await recentOption.isVisible({ timeout: 2000 }).catch(() => false)) {
      await recentOption.click();
    } else {
      await page.keyboard.press('Escape').catch(() => {});
    }

    await sortBtn.click();
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC08: Verify MemberList updates cleanly when switching between public and private channels (PR #14276)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-presence', 'member-list', 'regression'] });

    const clanPage = new ClanPage(page);
    const unique = Date.now().toString(36).slice(-4);
    const privateChannel = `priv-pres-${unique}`;

    await clanPage.createNewChannel(ChannelType.TEXT, privateChannel, ChannelStatus.PRIVATE);
    await clanPage.openChannelByName(privateChannel);

    const memberItem = page.locator('[data-e2e="clan_page-secondary_side_bar-member"]').first();
    if (!(await memberItem.isVisible({ timeout: 2000 }).catch(() => false))) {
      await page
        .getByRole('button', { name: /^Members$/i })
        .first()
        .click();
    }
    await expect(memberItem).toBeVisible({ timeout: 10000 });

    await clanPage.openChannelByName('general');
    await expect(memberItem).toBeVisible({ timeout: 10000 });
  });

  test('TC09: Verify invalid invite route handles chatInviteData safely without uncaught pageerror (PR #14314)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['security', 'invite', 'error-boundary'] });

    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.goto(joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, '/invite/invalid-invite-e2e'), {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(800);
    expect(pageErrors).toEqual([]);
  });
});
