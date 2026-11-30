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

test.describe('Voice Channel - Screen Share Annotation (Screen Draw)', () => {
  const clanFactory = new ClanFactory();
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await AuthHelper.setupAuthWithEmailPassword(page, AccountCredentials.account8);
    await clanFactory.setupClan(
      ClanSetupHelper.createConfig({
        clanNamePrefix: 'ScreenDraw',
        suiteName: 'Voice Channel Screen Draw',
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

  test('TC01: User shares screen in voice channel, draws annotation, uses Undo/Redo/Clear, and stops annotating', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['voice-channel', 'screen-share', 'screen-draw'] });
    const unique = Date.now().toString(36).slice(-6);
    const voiceName = `vc-draw-${unique}`;

    await AllureReporter.step('Create voice channel, join, and start screen share', async () => {
      await clanPage.createNewChannel(ChannelType.VOICE, voiceName);
      expect(await clanPage.isNewChannelPresent(voiceName)).toBe(true);

      const joined = await clanPage.joinVoiceChannel(voiceName);
      expect(joined).toBe(true);
      await expect(page.getByText(/Voice Connected|Video Connected/i).first()).toBeVisible({
        timeout: 15000,
      });

      const shared = await clanPage.shareScreen();
      expect(shared).toBe(true);
    });

    await AllureReporter.step('Open Screen Draw toolbar and verify tool buttons', async () => {
      const annotateBtn = page.getByRole('button', { name: /^Draw on your shared screen$/i });
      await expect(annotateBtn).toBeVisible({ timeout: 10000 });
      await annotateBtn.click();

      await expect(page.getByRole('button', { name: /^Pen$/i })).toBeVisible({ timeout: 5000 });
      await expect(page.getByRole('button', { name: /^Text$/i })).toBeVisible({ timeout: 5000 });
      await expect(page.getByRole('button', { name: /^Eraser$/i })).toBeVisible({ timeout: 5000 });
      await expect(page.getByRole('button', { name: /^Undo$/i })).toBeDisabled({ timeout: 5000 });
    });

    await AllureReporter.step(
      'Draw stroke on shared screen and test Undo, Redo, and Clear',
      async () => {
        await page.getByRole('button', { name: /^Pen$/i }).click();

        const mainArea = page.locator('main').first();
        const box = await mainArea.boundingBox();
        expect(box).not.toBeNull();
        if (box) {
          const startX = box.x + box.width * 0.35;
          const startY = box.y + box.height * 0.45;
          await page.mouse.move(startX, startY);
          await page.mouse.down();
          await page.mouse.move(startX + 120, startY + 60, { steps: 6 });
          await page.mouse.up();
        }

        const undoBtn = page.getByRole('button', { name: /^Undo$/i });
        const redoBtn = page.getByRole('button', { name: /^Redo$/i });
        const clearBtn = page.getByRole('button', { name: /^Clear all drawings$/i });

        await expect(undoBtn).toBeEnabled({ timeout: 5000 });
        await expect(clearBtn).toBeEnabled({ timeout: 5000 });

        await undoBtn.click();
        await expect(redoBtn).toBeEnabled({ timeout: 5000 });

        await redoBtn.click();
        await expect(clearBtn).toBeEnabled({ timeout: 5000 });

        await clearBtn.click();
        await expect(clearBtn).toBeDisabled({ timeout: 5000 });
      }
    );

    await AllureReporter.step('Stop annotating and disconnect from voice channel', async () => {
      const stopAnnotateBtn = page
        .getByRole('button', { name: /^Stop drawing on your screen$/i })
        .last();
      await stopAnnotateBtn.click();

      await expect(page.getByRole('button', { name: /^Pen$/i })).toBeHidden({ timeout: 5000 });
      await expect(page.getByRole('button', { name: /^Draw on your shared screen$/i })).toBeVisible(
        { timeout: 5000 }
      );

      const stopShareBtn = page.getByRole('button', { name: /^Stop screen share$/i }).first();
      if (await stopShareBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await stopShareBtn.click();
      }
      await page
        .getByRole('button', { name: /^Disconnect$/i })
        .first()
        .click();
    });
  });
});
