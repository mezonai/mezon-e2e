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

test.describe('Stream Channel - Floating Comments, Live Elsewhere Guard & Mini-Bar End Stream', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'LiveStream3',
        suiteName: 'Stream Channel Live 3',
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

  test('TC01: Publisher toggles floating comments, sees liveElsewhere guard on another stream channel, and ends stream from mini-bar', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['stream', 'live-elsewhere', 'floating-comments'] });
    const unique = Date.now().toString(36).slice(-6);
    const streamA = `stream-a-${unique}`;
    const streamB = `stream-b-${unique}`;
    const commentText = `Host note ${unique}`;

    await AllureReporter.step(
      'Create two stream channels and go live in the first channel',
      async () => {
        const addChannelBtn = page
          .locator('[data-e2e="clan_page-side_bar-button-add_channel"]')
          .first();
        const sidebarReady = await addChannelBtn.isVisible({ timeout: 10000 }).catch(() => false);
        if (!sidebarReady) {
          await page.reload({ waitUntil: 'domcontentloaded' });
          await expect(addChannelBtn).toBeVisible({ timeout: 20000 });
        }

        await clanPage.createNewChannel(ChannelType.STREAM, streamA);
        expect(await clanPage.isNewChannelPresent(streamA)).toBe(true);
        await clanPage.createNewChannel(ChannelType.STREAM, streamB);
        expect(await clanPage.isNewChannelPresent(streamB)).toBe(true);
        await clanPage.openChannelByName(streamA);

        await page.getByRole('button', { name: /^Go Live$/i }).click();
        const cameraOnlyBtn = page.getByRole('button', { name: /^Camera only$/i });
        await expect(cameraOnlyBtn).toBeVisible({ timeout: 5000 });
        await cameraOnlyBtn.click();

        const endStreamStageBtn = page
          .getByRole('button', { name: /End stream/i })
          .filter({ hasText: /End stream/i });
        await expect(endStreamStageBtn).toBeVisible({ timeout: 20000 });
      }
    );

    await AllureReporter.step(
      'Send a live comment and toggle Hide/Show floating comments',
      async () => {
        const commentToggle = page
          .locator('button[aria-label="Comment"], button[aria-label="Show floating comments"]')
          .first();
        await expect(commentToggle).toBeVisible({ timeout: 10000 });
        await commentToggle.click();

        const commentInput = page.getByPlaceholder('Write a comment…');
        await expect(commentInput).toBeVisible({ timeout: 5000 });
        await commentInput.fill(commentText);
        await commentInput.press('Enter');

        await expect(page.getByText(commentText)).toBeVisible({ timeout: 10000 });

        const hideCommentsBtn = page.getByRole('button', { name: /Hide floating comments/i });
        await expect(hideCommentsBtn).toBeVisible({ timeout: 5000 });
        await hideCommentsBtn.click();
        await expect(page.getByText(commentText)).toBeHidden({ timeout: 5000 });

        const showCommentsBtn = page.getByRole('button', { name: /Show floating comments/i });
        await expect(showCommentsBtn).toBeVisible({ timeout: 5000 });
        await showCommentsBtn.click();
        await expect(page.getByText(commentText)).toBeVisible({ timeout: 5000 });
      }
    );

    await AllureReporter.step(
      'Switch to second stream channel and verify liveElsewhere guard',
      async () => {
        await clanPage.openChannelByName(streamB);

        const goLiveBtn = page.getByRole('button', { name: /^Go Live$/i });
        await expect(goLiveBtn).toBeVisible({ timeout: 10000 });
        await expect(goLiveBtn).toHaveAttribute('aria-disabled', 'true', { timeout: 5000 });
        await expect(goLiveBtn).toHaveAttribute('title', /already live in another channel/i);
      }
    );

    await AllureReporter.step(
      'End stream from sidebar/footer mini-bar and verify Go Live re-enables',
      async () => {
        const miniBarEndBtn = page.locator('button[aria-label="End stream"]').first();
        await expect(miniBarEndBtn).toBeVisible({ timeout: 5000 });
        await miniBarEndBtn.click();

        const goLiveBtn = page.getByRole('button', { name: /^Go Live$/i });
        await expect(goLiveBtn).toHaveAttribute('aria-disabled', 'false', { timeout: 15000 });
      }
    );
  });

  test('TC02: Stream live comments validate empty/whitespace input, send via button, and align left clear of camera', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['stream', 'live-comments', 'left-align'] });
    const unique = Date.now().toString(36).slice(-6);
    const streamName = `stream-cmt-${unique}`;
    const commentOne = `Stream left 1 ${unique}`;
    const commentTwo = `Stream left 2 ${unique}`;

    await AllureReporter.step('Create stream channel and go live', async () => {
      await clanPage.createNewChannel(ChannelType.STREAM, streamName);
      expect(await clanPage.isNewChannelPresent(streamName)).toBe(true);
      await clanPage.openChannelByName(streamName);

      await page.getByRole('button', { name: /^Go Live$/i }).click();
      const cameraOnlyBtn = page.getByRole('button', { name: /^Camera only$/i });
      await expect(cameraOnlyBtn).toBeVisible({ timeout: 5000 });
      await cameraOnlyBtn.click();

      await expect(
        page.getByRole('button', { name: /End stream/i }).filter({ hasText: /End stream/i })
      ).toBeVisible({ timeout: 20000 });
    });

    await AllureReporter.step(
      'Validate empty/whitespace Send state, submit two comments, and verify left alignment',
      async () => {
        const commentToggle = page
          .locator('button[aria-label="Comment"], button[aria-label="Show floating comments"]')
          .first();
        await expect(commentToggle).toBeVisible({ timeout: 10000 });
        await commentToggle.click();

        const commentInput = page.getByPlaceholder('Write a comment…');
        await expect(commentInput).toBeVisible({ timeout: 5000 });
        const sendBtn = commentInput.locator('xpath=ancestor::div[1]').locator('button').last();

        await expect(sendBtn).toBeDisabled();
        await commentInput.fill('   ');
        await expect(sendBtn).toBeDisabled();

        await commentInput.fill(commentOne);
        await expect(sendBtn).toBeEnabled();
        await sendBtn.click();
        await expect(page.getByText(commentOne)).toBeVisible({ timeout: 10000 });

        await commentInput.fill(commentTwo);
        await commentInput.press('Enter');
        await expect(page.getByText(commentTwo)).toBeVisible({ timeout: 10000 });

        const stackContainer = page
          .getByText(commentTwo)
          .locator('xpath=ancestor::div[contains(@class, "items-start")][1]');
        await expect(stackContainer).toBeVisible({ timeout: 5000 });
      }
    );

    await AllureReporter.step('End stream cleanly', async () => {
      const miniBarEndBtn = page.locator('button[aria-label="End stream"]').first();
      await expect(miniBarEndBtn).toBeVisible({ timeout: 5000 });
      await miniBarEndBtn.click();
    });
  });
});
