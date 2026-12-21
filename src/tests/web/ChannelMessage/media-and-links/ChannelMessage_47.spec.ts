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

  test('TC01: Verify replying to an OGP message does not render OGP preview inside reply quote (PR #14376)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: 'ChannelMessage',
      tag: ['ogp', 'reply', 'pr-14376'],
    });

    const messageHelper = new MessageTestHelpers(page);
    const parentText = `ogp-parent-${Date.now().toString(36)} https://mezon.vn`;
    await messageHelper.sendTextMessage(parentText);

    const parentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: 'ogp-parent-' })
      .last();
    await expect(parentMsg).toBeVisible({ timeout: 10000 });
    await parentMsg.click({ button: 'right' });

    const replyItem = page
      .locator('[role="menuitem"], .contexify_item')
      .filter({ hasText: /^Reply|Trả lời/i })
      .first();
    await expect(replyItem).toBeVisible({ timeout: 5000 });
    await replyItem.click();

    const replyText = `reply-plain-${Date.now().toString(36)}`;
    await messageHelper.sendTextMessage(replyText);

    const replyMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: replyText })
      .last();
    await expect(replyMsg).toBeVisible({ timeout: 10000 });
    // Quoted reply snippet must not render an OGP preview card
    await expect(replyMsg.locator('[data-e2e*="ogp"], .ogp-preview')).toHaveCount(0);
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

  test('TC03: Verify search results pagination does not overflow its container (PR #14376)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: 'ChannelMessage',
      tag: ['search', 'pagination', 'pr-14376'],
    });

    const unique = `Paginate${Date.now().toString(36)}`;
    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });

    for (let i = 1; i <= 26; i++) {
      await composer.fill(`${unique}-${i}`);
      await composer.press('Enter');
      await page.waitForTimeout(150);
    }
    await expect(
      page
        .locator(generateE2eSelector('message.item'))
        .filter({ hasText: `${unique}-26` })
        .last()
    ).toBeVisible({ timeout: 15000 });

    const searchInput = page.getByPlaceholder('Search').first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.click();
    await searchInput.fill(unique);
    await searchInput.press('Enter');

    await expect(page.getByText(/Search Results|Results/i).first()).toBeVisible({ timeout: 15000 });

    const pageTwoBtn = page.getByRole('button', { name: '2', exact: true }).last();
    if (await pageTwoBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      const noOverflow = await pageTwoBtn.evaluate(btn => {
        const pager = btn.parentElement;
        if (!pager) return false;
        return pager.scrollWidth <= pager.clientWidth + 2;
      });
      expect(noOverflow).toBe(true);
    }
  });

  test('TC04: Verify malformed YouTube URL with non-11-char ID does not render lite-youtube embed (PR #14363)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      suite: AllureConfig.Suites.CHAT_PLATFORM,
      subSuite: 'ChannelMessage',
      tag: ['youtube', 'security', 'pr-14363'],
    });

    const messageHelper = new MessageTestHelpers(page);
    const badYt = `bad-yt-${Date.now().toString(36)} https://youtu.be/abc123),url(https://evil.example)`;
    await messageHelper.sendTextMessage(badYt);

    const sentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: 'bad-yt-' })
      .last();
    await expect(sentMsg).toBeVisible({ timeout: 10000 });
    await expect(sentMsg.locator('lite-youtube')).toHaveCount(0);
  });
});
