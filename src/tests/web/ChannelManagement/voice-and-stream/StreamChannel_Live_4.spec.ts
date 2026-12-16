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

test.describe('Stream Channel - Go Live Modal Switches & Screen Share Controls', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'LiveStream4',
        suiteName: 'Stream Channel Live 4',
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

  test('TC01: GoLiveModal toggles switches and cancels cleanly, then Go Live with screen share allows stopping screen share', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['stream', 'go-live-modal', 'screen-share'] });
    const unique = Date.now().toString(36).slice(-6);
    const streamName = `stream-scr-${unique}`;

    await AllureReporter.step('Create and open a Stream channel', async () => {
      await clanPage.createNewChannel(ChannelType.STREAM, streamName);
      expect(await clanPage.isNewChannelPresent(streamName)).toBe(true);
      await clanPage.openChannelByName(streamName);
      await expect(page.getByRole('button', { name: /^Go Live$/i })).toBeVisible({
        timeout: 10000,
      });
    });

    await AllureReporter.step('Open GoLiveModal, toggle switches, and cancel', async () => {
      await page.getByRole('button', { name: /^Go Live$/i }).click();

      const sysAudioSwitch = page.getByRole('switch', { name: /Also share system audio/i });
      const micSwitch = page.getByRole('switch', { name: /^Microphone$/i });
      const cameraSwitch = page.getByRole('switch', { name: /^Camera$/i });

      await expect(micSwitch).toHaveAttribute('aria-checked', 'true', { timeout: 5000 });
      await expect(cameraSwitch).toHaveAttribute('aria-checked', 'false', { timeout: 5000 });

      await micSwitch.click();
      await expect(micSwitch).toHaveAttribute('aria-checked', 'false');

      await cameraSwitch.click();
      await expect(cameraSwitch).toHaveAttribute('aria-checked', 'true');

      if (await sysAudioSwitch.isVisible({ timeout: 2000 }).catch(() => false)) {
        await expect(sysAudioSwitch).toHaveAttribute('aria-checked', 'false');
        await sysAudioSwitch.click();
        await expect(sysAudioSwitch).toHaveAttribute('aria-checked', 'true');
      }

      await page.getByRole('button', { name: /^Cancel$/i }).click();
      await expect(page.getByRole('button', { name: /^Camera only$/i })).toBeHidden({
        timeout: 5000,
      });
      await expect(page.getByText(/No one is currently in stream/i)).toBeVisible({
        timeout: 5000,
      });
    });

    await AllureReporter.step(
      'Start live stream with screen share and stop screen sharing',
      async () => {
        await page.getByRole('button', { name: /^Go Live$/i }).click();

        const modalGoLiveBtn = page.getByRole('button', { name: /^Go Live$/i }).last();
        await expect(modalGoLiveBtn).toBeVisible({ timeout: 5000 });
        await modalGoLiveBtn.click();

        const endStreamStageBtn = page
          .getByRole('button', { name: /End stream/i })
          .filter({ hasText: /End stream/i });
        await expect(endStreamStageBtn).toBeVisible({ timeout: 20000 });

        const stopScreenBtn = page.getByRole('button', { name: /^Stop sharing screen$/i });
        await expect(stopScreenBtn).toBeVisible({ timeout: 10000 });
        await expect(page.getByRole('button', { name: /^Change screen$/i })).toBeVisible({
          timeout: 5000,
        });

        await stopScreenBtn.click();
        await expect(stopScreenBtn).toBeHidden({ timeout: 5000 });
        await expect(page.getByRole('button', { name: /^Share screen$/i })).toBeVisible({
          timeout: 5000,
        });

        await endStreamStageBtn.click();
        await expect(page.getByText(/No one is currently in stream/i)).toBeVisible({
          timeout: 15000,
        });
      }
    );
  });
});
