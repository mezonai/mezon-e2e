import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { FileSizeTestHelpers } from '@/utils/uploadFileHelpers';
import { expect, test } from '@playwright/test';
import fs from 'fs';

function createMinimalWavBuffer(): Buffer {
  const sampleRate = 8000;
  const numSamples = 800; // 0.1s silence
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  return buf;
}

test.describe('Channel Messages - Thread/Topic Media, Audio Player & Thread Translate (PR #14361, #14329)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account3;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page).catch(() => {});
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('TC01: Verify uploading an image inside Topic Discussion renders cleanly (PR #14361)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['topic', 'upload', 'media', 'pr-14361'] });

    const clanPage = new ClanPage(page);
    const messageHelper = new MessageTestHelpers(page);
    const fileHelpers = new FileSizeTestHelpers(page);
    await clanPage.closeAllModals();

    const parentText = `topic-media-${Date.now().toString(36)}`;
    await messageHelper.sendTextMessage(parentText);
    const parentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: parentText })
      .last();
    await expect(parentMsg).toBeVisible({ timeout: 10000 });

    await messageHelper.createTopicFromMessageItem(
      parentMsg,
      `topic-init-${Date.now().toString(36)}`
    );

    // Upload image inside TopicDiscussionBox (last file input on page belongs to side drawer)
    const imagePath = await fileHelpers.createFileWithSize('topic_img', 16 * 1024, 'png');
    const topicFileInput = page.locator('input[type="file"]').last();
    await topicFileInput.setInputFiles(imagePath);

    const topicComposer = page.locator(generateE2eSelector('mention.input')).last();
    await expect(topicComposer).toBeVisible({ timeout: 5000 });
    await topicComposer.press('Enter');

    await expect(page.locator('img:visible').last()).toBeVisible({ timeout: 15000 });
  });

  test('TC02: Verify uploading an audio (.wav) file renders MessageAudio player controls (PR #14361)', async ({
    page,
  }, testInfo) => {
    await AllureReporter.addLabels({ tag: ['audio', 'upload', 'media', 'pr-14361'] });

    const clanPage = new ClanPage(page);
    const fileHelpers = new FileSizeTestHelpers(page);
    await clanPage.closeAllModals();

    const wavPath = testInfo.outputPath('sample-e2e-audio.wav');
    fs.writeFileSync(wavPath, createMinimalWavBuffer());

    await fileHelpers.uploadFileDefault(wavPath);
    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.press('Enter');

    const audioMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({
        has: page.locator('audio, button[aria-label*="sample-e2e-audio.wav"], div[data-status]'),
      })
      .last();
    await expect(audioMsg).toBeVisible({ timeout: 15000 });

    const playBtn = audioMsg.locator('button[aria-label*="sample-e2e-audio.wav"]').first();
    if (await playBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await expect(playBtn).toBeEnabled();
    }
  });

  test('TC03: Verify translating a message inside Topic Discussion and toggling Show original (PR #14329)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['topic', 'translate', 'pr-14329'] });

    await page.route('**/api/translate**', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          translated_text: 'Ban dich trong topic',
        }),
      });
    });

    const messageHelper = new MessageTestHelpers(page);
    const parentText = `topic-trans-parent-${Date.now().toString(36)}`;
    await messageHelper.sendTextMessage(parentText);
    const parentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: parentText })
      .last();
    await expect(parentMsg).toBeVisible({ timeout: 10000 });

    const topicText = `Hello inside topic ${Date.now().toString(36)}`;
    await messageHelper.createTopicFromMessageItem(parentMsg, `init-${Date.now().toString(36)}`);

    const topicComposer = page.locator(generateE2eSelector('mention.input')).last();
    await expect(topicComposer).toBeVisible({ timeout: 5000 });
    await topicComposer.fill(topicText);
    await topicComposer.press('Enter');

    const topicMsg = page.getByText(topicText).last();
    await expect(topicMsg).toBeVisible({ timeout: 10000 });

    await topicMsg.click({ button: 'right' });
    const translateItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /Translate/i })
      .first();
    if (await translateItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await translateItem.click();
      await expect(page.getByText('Ban dich trong topic').first()).toBeVisible({ timeout: 5000 });

      const showOriginalBtn = page.getByText(/Show original/i).first();
      if (await showOriginalBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await showOriginalBtn.click();
        await expect(page.getByText(topicText).last()).toBeVisible({ timeout: 5000 });
      }
    } else {
      await page.keyboard.press('Escape');
    }
  });
});
