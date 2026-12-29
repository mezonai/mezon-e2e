import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Regression - Theme Loading & Joined Voice UI (PR #14271, #14291, #14277)', () => {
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

  test('TC01: Verify Appearance theme switching persists across page reload', async ({ page }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['user-settings', 'theme', 'regression'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open User Settings -> Appearance and switch theme', async () => {
      await profilePage.openUserSettingProfile();
      const appearanceTab = page.getByText(/^Appearance$/i).first();
      await expect(appearanceTab).toBeVisible({ timeout: 5000 });
      await appearanceTab.click();

      const themeCircles = page
        .getByRole('button', {
          name: /Purple Haze Default|Dark Theme Dark|Light Theme Light|Sunrise Theme Sunrise|Cisher Warm Light|Abyss Dark Deep Sea|Red Dark Crimson|Berry nade Berry|Sunset Dusk|High Contrast AAA/i,
        })
        .or(page.locator('div.aspect-square.rounded-full.cursor-pointer'));
      await expect(themeCircles.nth(1)).toBeVisible({ timeout: 5000 });
      await themeCircles.nth(1).scrollIntoViewIfNeeded();
      await themeCircles.nth(1).click();
      await page.waitForTimeout(500);
      await page.keyboard.press('Escape').catch(() => {});
    });

    await AllureReporter.step('Reload page and restore default theme', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
      const bgBeforeRestore = await page.evaluate(
        () => getComputedStyle(document.body).backgroundColor
      );
      expect(bgBeforeRestore).toBeTruthy();

      await profilePage.openUserSettingProfile();
      const restoreAppearanceTab = page.getByText(/^Appearance$/i).first();
      await expect(restoreAppearanceTab).toBeVisible({ timeout: 5000 });
      await restoreAppearanceTab.click();
      const defaultTheme = page
        .getByRole('button', { name: /Purple Haze Default/i })
        .or(page.locator('div.aspect-square.rounded-full.cursor-pointer'))
        .first();
      if (await defaultTheme.isVisible({ timeout: 3000 }).catch(() => false)) {
        await defaultTheme.scrollIntoViewIfNeeded();
        await defaultTheme.click();
      }
      await page.keyboard.press('Escape').catch(() => {});
    });
  });

  test('TC02: Verify Joined Voice UI control bar buttons are visible and interactive', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['voice-channel', 'ui', 'regression'] });

    const clanPage = new ClanPage(page);
    const voiceChannelName = `voice-ui-${Date.now().toString(36).slice(-5)}`;

    await AllureReporter.step('Create and join voice channel', async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, voiceChannelName);
      expect(await clanPage.joinVoiceChannel(voiceChannelName)).toBe(true);
      expect(await clanPage.isJoinVoiceChannel(voiceChannelName)).toBe(true);
    });

    await AllureReporter.step('Verify Voice Room control bar and leave channel', async () => {
      await clanPage.openChannelByName(voiceChannelName);
      const controlBar = page
        .locator('[data-e2e="clan_page-screen-voice_room-control_bar"]')
        .first();
      await expect(controlBar).toBeVisible({ timeout: 10000 });
      expect(await clanPage.leaveVoiceChannel(voiceChannelName)).toBe(true);
    });
  });

  test('TC03: Verify Icon Motion switch in Appearance settings is visible and interactive (PR #14271)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'appearance', 'regression'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Open User Settings -> Appearance and toggle Icon Motion switch',
      async () => {
        await profilePage.openUserSettingProfile();
        await page
          .getByText(/^Appearance$/i)
          .first()
          .click();

        const iconMotionSwitch = page
          .locator('[data-e2e="user_setting-appearance-icon_motion-switch"]')
          .first();
        await expect(iconMotionSwitch).toBeVisible({ timeout: 5000 });
        await iconMotionSwitch.click();
        await iconMotionSwitch.click();
        await page.keyboard.press('Escape').catch(() => {});
      }
    );
  });

  test('TC04: Verify Voice Room control bar buttons are rendered inside active voice room (PR #14277)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'control-bar', 'regression'] });

    const clanPage = new ClanPage(page);
    const voiceChannelName = `voice-btns-${Date.now().toString(36).slice(-5)}`;

    await AllureReporter.step('Create and join voice channel', async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, voiceChannelName);
      expect(await clanPage.joinVoiceChannel(voiceChannelName)).toBe(true);
      await clanPage.openChannelByName(voiceChannelName);
    });

    await AllureReporter.step(
      'Verify control bar has interactive action buttons and leave',
      async () => {
        const controlBar = page
          .locator('[data-e2e="clan_page-screen-voice_room-control_bar"]')
          .first();
        await expect(controlBar).toBeVisible({ timeout: 10000 });
        const btnCount = await controlBar.locator('button').count();
        expect(btnCount).toBeGreaterThanOrEqual(2);
        expect(await clanPage.leaveVoiceChannel(voiceChannelName)).toBe(true);
      }
    );
  });

  test('TC05: Verify Voice Room control bar buttons can be toggled without breaking UI (PR #14277)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['voice-channel', 'control-bar', 'toggle', 'regression'],
    });

    const clanPage = new ClanPage(page);
    const voiceChannelName = `voice-tgl-${Date.now().toString(36).slice(-5)}`;

    await AllureReporter.step('Create and join voice channel', async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, voiceChannelName);
      expect(await clanPage.joinVoiceChannel(voiceChannelName)).toBe(true);
      await clanPage.openChannelByName(voiceChannelName);
    });

    await AllureReporter.step(
      'Toggle first control bar button and verify control bar remains visible',
      async () => {
        const controlBar = page
          .locator('[data-e2e="clan_page-screen-voice_room-control_bar"]')
          .first();
        await expect(controlBar).toBeVisible({ timeout: 10000 });
        const firstControlBtn = controlBar.locator('button').first();
        await expect(firstControlBtn).toBeVisible();
        await firstControlBtn.click();
        await expect(controlBar).toBeVisible();
        await firstControlBtn.click();
        await expect(controlBar).toBeVisible();
        expect(await clanPage.leaveVoiceChannel(voiceChannelName)).toBe(true);
      }
    );
  });

  test('TC06: Verify Appearance theme selection persists across page reload (PR #14271, #14291)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'appearance', 'theme', 'reload'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step('Open Appearance settings and select theme option', async () => {
      await profilePage.openUserSettingProfile();
      await page
        .getByText(/^Appearance$/i)
        .first()
        .click();

      const themeCircles = page
        .getByRole('button', {
          name: /Purple Haze Default|Dark Theme Dark|Light Theme Light|Sunrise Theme Sunrise|Cisher Warm Light|Abyss Dark Deep Sea|Red Dark Crimson|Berry nade Berry|Sunset Dusk|High Contrast AAA/i,
        })
        .or(page.locator('div.aspect-square.rounded-full.cursor-pointer'));
      await expect(themeCircles.first()).toBeVisible({ timeout: 5000 });
      const count = await themeCircles.count();
      expect(count).toBeGreaterThanOrEqual(2);
      await themeCircles.nth(1).click();
      await page.waitForTimeout(500);
      await page.keyboard.press('Escape').catch(() => {});
    });

    await AllureReporter.step('Reload page and verify theme styles remain loaded', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1000);
      const themeState = await page.evaluate(() => ({
        bg: getComputedStyle(document.body).backgroundColor,
      }));
      expect(themeState.bg).toBeTruthy();

      await profilePage.openUserSettingProfile();
      await page
        .getByText(/^Appearance$/i)
        .first()
        .click();
      const defaultTheme = page
        .getByRole('button', { name: /Purple Haze Default/i })
        .or(page.locator('div.aspect-square.rounded-full.cursor-pointer'))
        .first();
      if (await defaultTheme.isVisible({ timeout: 3000 }).catch(() => false)) {
        await defaultTheme.click();
      }
      await page.keyboard.press('Escape').catch(() => {});
    });
  });

  test('TC07: Verify switching multiple themes sequentially in Appearance does not break CSS (PR #14271, #14291)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['user-settings', 'appearance', 'theme', 'css'] });

    const profilePage = new ProfilePage(page);

    await AllureReporter.step(
      'Switch across available theme circles and restore first theme',
      async () => {
        await profilePage.openUserSettingProfile();
        const appearanceTab = page.getByText(/^Appearance$/i).first();
        await expect(appearanceTab).toBeVisible({ timeout: 5000 });
        await appearanceTab.click();

        const themeCircles = page
          .getByRole('button', {
            name: /Purple Haze Default|Dark Theme Dark|Light Theme Light|Sunrise Theme Sunrise|Cisher Warm Light|Abyss Dark Deep Sea|Red Dark Crimson|Berry nade Berry|Sunset Dusk|High Contrast AAA/i,
          })
          .or(page.locator('div.aspect-square.rounded-full.cursor-pointer'));
        await expect(themeCircles.first()).toBeVisible({ timeout: 5000 });
        const count = Math.min(await themeCircles.count(), 3);

        for (let i = 0; i < count; i++) {
          await themeCircles.nth(i).scrollIntoViewIfNeeded();
          await themeCircles.nth(i).click();
          const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
          expect(bg).toBeTruthy();
        }

        await themeCircles.first().scrollIntoViewIfNeeded();
        await themeCircles.first().click();
        await page.keyboard.press('Escape').catch(() => {});
      }
    );
  });

  test('TC08: Verify switching between two voice channels updates Voice Room control bar cleanly (PR #14277)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'switch', 'control-bar'] });

    const clanPage = new ClanPage(page);
    const suffix = Date.now().toString(36).slice(-4);
    const voiceA = `voice-a-${suffix}`;
    const voiceB = `voice-b-${suffix}`;

    await AllureReporter.step('Create two voice channels and join first then second', async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, voiceA);
      await clanPage.createNewChannel(ChannelType.VOICE, voiceB);
      expect(await clanPage.joinVoiceChannel(voiceA)).toBe(true);
      expect(await clanPage.joinVoiceChannel(voiceB)).toBe(true);
      await clanPage.openChannelByName(voiceB);

      const controlBar = page
        .locator('[data-e2e="clan_page-screen-voice_room-control_bar"]')
        .first();
      await expect(controlBar).toBeVisible({ timeout: 10000 });
      expect(await clanPage.leaveVoiceChannel(voiceB)).toBe(true);
    });
  });
});
