import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { splitDomainAndPath } from '@/utils/domain';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Channel Link Navigation', () => {
  const clanFactory = new ClanFactory();

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage1, page);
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

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Sending a channel URL in #general renders channel link and navigates on click', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-message', 'channel-link'] });
    const clanPage = new ClanPage(page);
    const messageHelpers = new MessageTestHelpers(page);
    const targetChannel = `link-ch-${Date.now().toString(36)}`.slice(0, 18);

    await AllureReporter.step(
      `Create target channel ${targetChannel} and capture URL`,
      async () => {
        await clanPage.createNewChannel(ChannelType.TEXT, targetChannel);
        expect(await clanPage.isNewChannelPresent(targetChannel)).toBe(true);
        await clanPage.openChannelByName(targetChannel);
      }
    );

    const targetChannelUrl = page.url();
    expect(targetChannelUrl).toContain('/channels/');

    await AllureReporter.step(
      'Switch to general, send channel URL and click rendered link',
      async () => {
        await clanPage.openChannelByName('general');
        await messageHelpers.sendTextMessage(targetChannelUrl);

        const sentMsg = page
          .locator('[data-e2e="message-item"]')
          .filter({ hasText: targetChannel })
          .last();
        await expect(sentMsg).toBeVisible({ timeout: 10000 });

        const linkEl = sentMsg.getByText(new RegExp(`#?${targetChannel}`, 'i')).first();
        await expect(linkEl).toBeVisible({ timeout: 5000 });
        await linkEl.click();

        await page.waitForURL(
          url => url.toString().includes(targetChannelUrl.split('/channels/')[1] || ''),
          {
            timeout: 10000,
          }
        );
      }
    );
  });
});
