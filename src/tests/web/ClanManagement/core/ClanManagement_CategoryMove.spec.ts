import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ChannelSettingPage } from '@/pages/ChannelSettingPage';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ClanMenuPanel } from '@/pages/Clan/ClanMenuPanel';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Settings - Move Channel Category (PR #14514)', () => {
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

  test('Verify changing channel category updates category name in Channel Settings (MEZON-1845)', async ({
    page,
  }) => {
    await AllureReporter.addTestParameters({
      testType: AllureConfig.TestTypes.E2E,
      userType: AllureConfig.UserTypes.AUTHENTICATED,
      severity: AllureConfig.Severity.NORMAL,
    });
    await AllureReporter.addLabels({ tag: ['channel-settings', 'category', 'pr-14514'] });

    const clanPage = new ClanPage(page);
    const menuPanel = new ClanMenuPanel(page);
    const channelSettingPage = new ChannelSettingPage(page);
    const unique = Date.now().toString(36).slice(-5);
    const targetCategory = `CatTarget_${unique}`;
    const channelName = `cat-move-${unique}`;

    await AllureReporter.step('Create target category and text channel', async () => {
      await menuPanel.createCategory(targetCategory);
      await clanPage.createNewChannel(ChannelType.TEXT, channelName);
      expect(await clanPage.isNewChannelPresent(channelName)).toBe(true);
    });

    await AllureReporter.step('Change channel category in Channel Settings', async () => {
      await clanPage.openChannelSettings(channelName);
      await channelSettingPage.openCategoryTab();
      await channelSettingPage.changeCategory(targetCategory);
      await channelSettingPage.verifyCategory(targetCategory);
      await channelSettingPage.closeChannelSettings();
    });

    await AllureReporter.step(
      'Re-open Channel Settings and verify new category persists',
      async () => {
        await clanPage.openChannelSettings(channelName);
        await channelSettingPage.openCategoryTab();
        await channelSettingPage.verifyCategory(targetCategory);
        await channelSettingPage.closeChannelSettings();
      }
    );
  });
});
