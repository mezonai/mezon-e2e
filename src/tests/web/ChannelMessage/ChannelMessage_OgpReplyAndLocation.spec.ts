import { AllureConfig } from '@/config/allure.config';
import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - OGP on Reply & Location Card UI (PR #14376, #14219)', () => {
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

  test('TC01: Verify replying with an HTTPS link renders message and OGP/link cleanly (PR #14376)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: 'ChannelMessage',
      tag: ['ogp', 'reply', 'pr-14376'],
    });

    const messageHelper = new MessageTestHelpers(page);
    const parentText = `ogp-parent-${Date.now().toString(36)}`;
    await messageHelper.sendTextMessage(parentText);

    const parentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: parentText })
      .last();
    await expect(parentMsg).toBeVisible({ timeout: 10000 });
    await parentMsg.click({ button: 'right' });

    const replyItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /^Reply|Trả lời/i })
      .first();
    await expect(replyItem).toBeVisible({ timeout: 5000 });
    await replyItem.click();

    const replyText = `reply-link-${Date.now().toString(36)} https://mezon.vn`;
    await messageHelper.sendTextMessage(replyText);

    const replyMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: `reply-link-` })
      .last();
    await expect(replyMsg).toBeVisible({ timeout: 10000 });
    await expect(replyMsg.locator('a[href*="mezon.vn"]').first()).toBeVisible({ timeout: 5000 });
  });

  test('TC02: Verify Google Maps location link renders safely without breaking channel composer (PR #14219)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: 'ChannelMessage',
      tag: ['location', 'pr-14219'],
    });

    const messageHelper = new MessageTestHelpers(page);
    const mapsUrl = 'https://www.google.com/maps?q=21.0285,105.8542&z=14&t=m&mapclient=embed';
    await messageHelper.sendTextMessage(mapsUrl);

    const sentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: /Your location/i })
      .last();
    await expect(sentMsg).toBeVisible({ timeout: 10000 });
    await expect(sentMsg.locator('a[href*="openstreetmap.org"]').first()).toBeVisible({
      timeout: 5000,
    });
  });
});
