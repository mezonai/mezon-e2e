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

test.describe('Voice Channel - Live Floating Comments Input, Stack & Click-Through', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'VoiceComment',
        suiteName: 'Voice Channel Live Comments Web',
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

  test('TC01: Voice live comment input disables Send on empty/whitespace, submits via Send button, and toggles Hide/Show', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'live-comments', 'input-validation'] });
    const unique = Date.now().toString(36).slice(-6);
    const voiceChannelName = `vc-cmt-${unique}`;
    const commentText = `Voice btn send ${unique}`;

    await AllureReporter.step('Create and join voice channel', async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, voiceChannelName);
      expect(await clanPage.isNewChannelPresent(voiceChannelName)).toBe(true);
      const joined = await clanPage.joinVoiceChannel(voiceChannelName);
      expect(joined).toBe(true);
      await expect(page.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
    });

    await AllureReporter.step(
      'Open comment input, verify empty/whitespace guard, and send via button',
      async () => {
        const commentToggle = page
          .locator('button[aria-label="Comment"], button[aria-label="Show floating comments"]')
          .first();
        await expect(commentToggle).toBeVisible({ timeout: 10000 });
        await commentToggle.click();

        const commentInput = page.getByPlaceholder('Write a comment…');
        await expect(commentInput).toBeVisible({ timeout: 5000 });
        const inputWrapper = commentInput.locator('xpath=ancestor::div[1]');
        const sendBtn = inputWrapper.locator('button').last();

        await expect(sendBtn).toBeDisabled();
        await commentInput.fill('   ');
        await expect(sendBtn).toBeDisabled();

        await commentInput.fill(commentText);
        await expect(sendBtn).toBeEnabled();
        await sendBtn.click();

        await expect(commentInput).toHaveValue('');
        await expect(page.getByText(commentText)).toBeVisible({ timeout: 10000 });
      }
    );

    await AllureReporter.step('Hide and re-show floating comments', async () => {
      const hideBtn = page.getByRole('button', { name: /Hide floating comments/i });
      await expect(hideBtn).toBeVisible({ timeout: 5000 });
      await hideBtn.click();
      await expect(page.getByText(commentText)).toBeHidden({ timeout: 5000 });

      const showBtn = page.getByRole('button', { name: /Show floating comments/i });
      await expect(showBtn).toBeVisible({ timeout: 5000 });
      await showBtn.click();
      await expect(page.getByText(commentText)).toBeVisible({ timeout: 5000 });
    });
  });

  test('TC02: Multiple voice comments stack cleanly and bubbles use pointer-events-none click-through', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'live-comments', 'click-through'] });
    const unique = Date.now().toString(36).slice(-6);
    const voiceChannelName = `vc-stk-${unique}`;
    const firstComment = `Voice stack 1 ${unique}`;
    const secondComment = `Voice stack 2 ${unique}`;

    await AllureReporter.step('Create and join voice channel', async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, voiceChannelName);
      expect(await clanPage.isNewChannelPresent(voiceChannelName)).toBe(true);
      const joined = await clanPage.joinVoiceChannel(voiceChannelName);
      expect(joined).toBe(true);
      await expect(page.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });
    });

    await AllureReporter.step(
      'Send two comments and verify stacked non-blocking bubbles',
      async () => {
        const commentToggle = page
          .locator('button[aria-label="Comment"], button[aria-label="Show floating comments"]')
          .first();
        await expect(commentToggle).toBeVisible({ timeout: 10000 });
        await commentToggle.click();

        const commentInput = page.getByPlaceholder('Write a comment…');
        await expect(commentInput).toBeVisible({ timeout: 5000 });

        await commentInput.fill(firstComment);
        await commentInput.press('Enter');
        await expect(page.getByText(firstComment)).toBeVisible({ timeout: 10000 });

        await commentInput.fill(secondComment);
        await commentInput.press('Enter');
        await expect(page.getByText(secondComment)).toBeVisible({ timeout: 10000 });

        const bubblePointerEvents = await page
          .getByText(secondComment)
          .locator('xpath=ancestor::div[contains(@class, "pointer-events-none")][1]')
          .evaluate(el => getComputedStyle(el).pointerEvents);
        expect(bubblePointerEvents).toBe('none');
      }
    );
  });
});
