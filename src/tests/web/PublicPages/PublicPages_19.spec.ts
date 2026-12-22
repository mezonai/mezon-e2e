import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

const baseUrl = WEBSITE_CONFIGS.MEZON.baseURL;

test.describe('Public feature routes - sitemap, YouTube embed and desktop app prompt', () => {
  test('sitemap.xml returns valid XML with the main discover and chat URLs', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['sitemap', 'discover', 'chat', 'public-pages'] });

    const response = await page.request.get(new URL('/sitemap.xml', baseUrl).toString());

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/xml/i);

    const xml = await response.text();
    expect(xml).toMatch(/<\?xml\s+version=["']1\.0["']/i);
    expect(xml).toMatch(
      /<urlset\b[^>]*xmlns=["']https?:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["']/i
    );
    expect(xml).toMatch(/<\/urlset>\s*$/i);
    const locations = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/gi), match => new URL(match[1]));
    expect(locations.length).toBeGreaterThan(0);
    expect(xml.match(/<url>/gi)?.length).toBe(locations.length);
    expect(locations.some(location => location.pathname === '/clans')).toBe(true);
    expect(locations.some(location => location.pathname === '/chat/')).toBe(true);
  });

  test('robots.txt includes a Sitemap directive pointing to a reachable sitemap', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['sitemap', 'robots', 'public-pages'] });

    const response = await page.request.get(new URL('/robots.txt', baseUrl).toString());
    expect(response.status()).toBe(200);
    const body = await response.text();
    const sitemapMatch = body.match(/^Sitemap:\s*(\S+)/im);
    expect(sitemapMatch).toBeTruthy();

    const sitemapUrl = sitemapMatch?.[1] ?? '';
    const sitemapResponse = await page.request.get(sitemapUrl);
    expect(sitemapResponse.status()).toBe(200);
  });

  test('YouTube embed route renders a player for a valid video URL', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['youtube', 'embed', 'public-pages'] });

    await page.goto(
      new URL(
        '/embed/youtube?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdQw4w9WgXcQ%26t%3D42',
        baseUrl
      ).toString(),
      { waitUntil: 'domcontentloaded' }
    );

    const player = page.getByTitle('YouTube video player');
    await expect(player).toBeVisible({ timeout: 10000 });
    await expect(player).toHaveAttribute(
      'src',
      /^https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ\?.*start=42/
    );
  });

  test('invalid YouTube embed URL shows the safe fallback instead of an iframe', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['youtube', 'embed', 'validation', 'public-pages'] });

    await page.goto(new URL('/embed/youtube?v=invalid', baseUrl).toString(), {
      waitUntil: 'domcontentloaded',
    });

    await expect(page.getByText('This link does not point to a YouTube video.')).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByTitle('YouTube video player')).toHaveCount(0);
  });

  test('YouTube embed rejects video IDs that are not 11 characters (PR #14363)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['youtube', 'embed', 'validation', 'pr-14363'] });

    for (const badUrl of ['/embed/youtube?v=short123', '/embed/youtube?v=tooLongVideoId123']) {
      await page.goto(new URL(badUrl, baseUrl).toString(), {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.getByText('This link does not point to a YouTube video.')).toBeVisible({
        timeout: 10000,
      });
      await expect(page.getByTitle('YouTube video player')).toHaveCount(0);
    }
  });

  test('invite deep link offers Continue in browser on desktop', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['invite', 'desktop-app', 'deep-link'] });

    await page.goto(new URL('/invite/e2e-desktop-prompt-check', baseUrl).toString(), {
      waitUntil: 'domcontentloaded',
    });

    const continueInBrowser = page
      .getByRole('button', { name: /Continue in browser/i })
      .or(
        page
          .locator('div')
          .filter({ hasText: /Open this link in the Mezon desktop app\?/i })
          .getByRole('button', { name: /^Close$/i })
      )
      .first();
    await expect(continueInBrowser).toBeVisible({ timeout: 10000 });
    await continueInBrowser.click();
    await expect(continueInBrowser).toBeHidden({ timeout: 5000 });
  });

  test('desktop app launch reports the web fallback when the app is not installed', async ({
    page,
  }) => {
    await page.goto(new URL('/meeting/e2e-desktop-launch-check', baseUrl).toString(), {
      waitUntil: 'domcontentloaded',
    });

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByRole('button', { name: /^Open app$/i }).click();
    await expect(dialog.getByRole('status')).toContainText(/wasn't detected|not installed/i, {
      timeout: 5000,
    });
    await expect(dialog.locator('a[target="_blank"]')).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Continue in browser/i })).toBeVisible();
    await dialog.getByRole('button', { name: /Continue in browser/i }).click();
    await expect(dialog).toBeHidden();
  });

  test('mobile channel link opens the matching channel deep link in Mezon', async ({ browser }) => {
    const account = AccountCredentials.accountKien10;
    const clanFactory = new ClanFactory();
    const setupContext = await browser.newContext();
    const setupPage = await setupContext.newPage();

    let channelUrl = '';
    try {
      const auth = await AuthHelper.setupAuthWithEmailPassword(setupPage, account);
      await AuthHelper.prepareBeforeTest(
        setupPage,
        joinUrlPaths(baseUrl, ROUTES.DIRECT_FRIENDS),
        auth
      );
      await clanFactory.setupClan(ClanSetupHelper.configs.channelMessage1, setupPage);
      await new ClanPage(setupPage).openChannelByName('general');
      channelUrl = setupPage.url();
    } finally {
      await setupContext.close();
    }

    const context = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (Linux; Android 12; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    });
    const page = await context.newPage();

    try {
      const auth = await AuthHelper.setupAuthWithEmailPassword(page, account);
      await AuthHelper.prepareBeforeTest(page, channelUrl, auth);

      const channelPath = new URL(page.url()).pathname;
      expect(channelPath).toMatch(/^\/chat\/clans\/\d+\/channels\/\d+\/?$/);
      const openAppModal = page.getByTestId('mobile-open-app-modal');
      const openAppCta = page.getByTestId('mobile-open-app-modal-cta');
      await expect(openAppModal).toBeVisible({ timeout: 10000 });
      await expect(openAppCta).toBeVisible({ timeout: 5000 });
      await expect(openAppCta).toContainText(/Open Mezon|Open in Mezon App/i);
    } finally {
      await clanFactory.cleanupClan(page).catch(() => {});
      await AuthHelper.logout(page).catch(() => {});
      await context.close();
    }
  });

  test('unknown route renders fallback view cleanly without uncaught page errors', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    await page.goto(new URL(`/non-existent-e2e-route-${Date.now()}`, baseUrl).toString(), {
      waitUntil: 'domcontentloaded',
    });

    await expect(page.locator('body')).not.toBeEmpty({ timeout: 10000 });
    await page.waitForTimeout(1000);
    expect(pageErrors).toEqual([]);
  });

  test('external meeting pre-join renders Test mic control cleanly (PR #14449)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({
      tag: ['meeting', 'waiting-room', 'public-pages', 'pr-14449'],
    });

    await page.goto(new URL('/meeting/e2e-test-code', baseUrl).toString(), {
      waitUntil: 'domcontentloaded',
    });

    const testMicBtn = page.getByRole('button', { name: /^Test mic$/i }).first();
    const isDeployed = await testMicBtn.isVisible({ timeout: 5000 }).catch(() => false);
    test.skip(
      !isDeployed,
      'External Meet Mic Test (PR #14449) is not deployed on this environment yet'
    );

    await testMicBtn.click();
    const stopTestBtn = page.getByRole('button', { name: /^Stop test$/i }).first();
    if (await stopTestBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await stopTestBtn.click();
    }
  });
});
