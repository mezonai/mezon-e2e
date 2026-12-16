import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanNotificationPage } from '@/pages/Clan/ClanNotificationPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { test } from '@playwright/test';

test.describe('Clan Management - Channel Notification Overrides', () => {
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'NotifOverride',
        suiteName: 'Clan Notification Overrides',
      }),
      page
    );
    clanFactory.setClanUrl(
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, splitDomainAndPath(clanFactory.getClanUrl()).path)
    );
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const credentials = await AuthHelper.setupAuthWithEmailPassword(
      page,
      AccountCredentials.account8
    );
    await AuthHelper.prepareBeforeTest(page, clanFactory.getClanUrl(), credentials);
    await clanFactory.cleanupClan(page);
    await AuthHelper.logout(page);
    await context.close();
  });

  test('TC01: Add channel notification override, configure Mentions and Mute, verify persistence, and remove override', async ({
    page,
  }) => {
    await AllureReporter.addDescription(`
      **Test Objective:** Verify that a user can add a channel notification override in Clan Notification Settings, configure Mentions + Mute, persist the settings across modal reopen, and remove the override.
    `);
    await AllureReporter.addLabels({
      tag: ['clan-management', 'notification-settings', 'channel-override'],
    });

    const clanNotifPage = new ClanNotificationPage(page);

    await AllureReporter.step(
      'Open Clan Notification Settings and add override for general channel',
      async () => {
        await clanNotifPage.open();
        await clanNotifPage.addOverride('general');
        await clanNotifPage.verifyOverrideControls();
      }
    );

    await AllureReporter.step(
      'Configure MENTIONS + Mute and verify persistence after reopening modal',
      async () => {
        await clanNotifPage.selectOverrideOption('MENTIONS');
        await clanNotifPage.setMute(true);
        await clanNotifPage.verifyOverrideState('MENTIONS', true);
        await clanNotifPage.close();

        await clanNotifPage.open();
        await clanNotifPage.verifyOverrideState('MENTIONS', true);
      }
    );

    await AllureReporter.step('Remove channel notification override and close modal', async () => {
      await clanNotifPage.removeOverride('general');
      await clanNotifPage.close();
    });
  });
});
