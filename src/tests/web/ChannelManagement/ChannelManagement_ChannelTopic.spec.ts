import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Channel Management - Channel Topic & Character Counter', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'ChanTopic',
        suiteName: 'Channel Topic Settings',
      }),
      page
    );
    clanFactory.setClanUrl(
      joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, splitDomainAndPath(clanFactory.getClanUrl()).path)
    );
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    clanPage = new ClanPage(page);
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

  test('TC01: Set channel topic in Channel Settings Overview, verify remaining counter, save and persist', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-management', 'channel-topic', 'overview'] });
    const unique = Date.now().toString(36).slice(-6);
    const channelName = `topic-ch-${unique}`;
    const topicText = `Topic ${unique}`;
    const expectedRemaining = String(512 - topicText.length);

    await AllureReporter.step('Create text channel and open Channel Settings', async () => {
      await clanPage.createNewChannel(ChannelType.TEXT, channelName);
      expect(await clanPage.isNewChannelPresent(channelName)).toBe(true);
      await clanPage.openChannelSettings(channelName);
    });

    await AllureReporter.step(
      'Update channel topic, verify character counter, and save',
      async () => {
        const topicContainer = page.locator(
          '[data-e2e="channel_setting_page-overview-input-channel_topic"]'
        );
        await expect(topicContainer).toBeVisible({ timeout: 5000 });

        const topicTextarea = topicContainer.locator('textarea');
        await topicTextarea.fill(topicText);
        await expect(topicContainer.getByText(expectedRemaining, { exact: true })).toBeVisible({
          timeout: 5000,
        });

        const saveBtn = page.getByRole('button', { name: /^Save Changes$/i }).first();
        await expect(saveBtn).toBeEnabled({ timeout: 5000 });
        await saveBtn.click();
        await expect(saveBtn).toBeHidden({ timeout: 8000 });

        await page.keyboard.press('Escape');
      }
    );

    await AllureReporter.step('Reopen Channel Settings and verify topic persisted', async () => {
      await clanPage.openChannelSettings(channelName);
      const topicTextarea = page
        .locator('[data-e2e="channel_setting_page-overview-input-channel_topic"] textarea')
        .first();
      await expect(topicTextarea).toHaveValue(topicText, { timeout: 5000 });
    });
  });
});
