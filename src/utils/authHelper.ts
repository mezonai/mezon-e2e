import { AccountCredentials, persistentAuthConfigs, WEBSITE_CONFIGS } from '@/config/environment';
import { LoginPage } from '@/pages/LoginPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { MezonCredentials } from '@/types';
import { Browser, Page, test } from '@playwright/test';
import ClanSelector from '@/data/selectors/ClanSelector';
import fs from 'fs';
import path from 'path';

export type AccountKey = keyof typeof persistentAuthConfigs;
type LocalStorageCredentials = Record<string, string> | null;

const MEZON_DEV_ORIGIN = 'https://dev-mezon.nccsoft.vn';
const AUTH_DIR = process.env.PLAYWRIGHT_AUTH_DIR?.trim()
  ? path.resolve(process.env.PLAYWRIGHT_AUTH_DIR.trim())
  : path.resolve('playwright/.auth');
const WARMUP_ATTEMPTED_FILE = path.join(AUTH_DIR, '.warmup_attempted.json');
const WARMUP_COOLDOWN_FILE = path.join(AUTH_DIR, '.warmup_cooldown.json');
const parsedCacheMaxAge = Number.parseInt(process.env.AUTH_CACHE_MAX_AGE_MINUTES || '', 10);
const MAX_CACHE_AGE_MINUTES =
  Number.isFinite(parsedCacheMaxAge) && parsedCacheMaxAge > 0 ? parsedCacheMaxAge : 240;
const STALE_LOCK_MS = 120_000;
const RATE_LIMIT_COOLDOWN_MS = 60_000;

const parsePositiveInt = (value: string | undefined, fallback: number): number => {
  if (value === undefined) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

export const PREAUTH_ACCOUNTS: Array<{ key: string; creds: MezonCredentials }> = [
  { key: 'account1', creds: AccountCredentials.account1 },
  { key: 'account8', creds: AccountCredentials.account8 },
  { key: 'account4', creds: AccountCredentials.account4 },
  { key: 'account6', creds: AccountCredentials.account6 },
  { key: 'account2', creds: AccountCredentials.account2 },
  { key: 'account3', creds: AccountCredentials.account3 },
  { key: 'account5', creds: AccountCredentials.account5 },
  { key: 'account7', creds: AccountCredentials.account7 },
  { key: 'account9', creds: AccountCredentials.account9 },
  { key: 'account2-1', creds: AccountCredentials['account2-1'] },
  { key: 'account2-2', creds: AccountCredentials['account2-2'] },
  { key: 'account2-3', creds: AccountCredentials['account2-3'] },
  { key: 'account2-4', creds: AccountCredentials['account2-4'] },
  { key: 'account2-5', creds: AccountCredentials['account2-5'] },
];

const isDevEnvironment = (): boolean => {
  try {
    return new URL(WEBSITE_CONFIGS.MEZON.baseURL).origin === MEZON_DEV_ORIGIN;
  } catch {
    return false;
  }
};

export class AuthHelper {
  /**
   * Set authentication data for a specific account
   * @param page Playwright page instance
   * @param credentials Object containing all localStorage data
   * @returns The account key that was set
   */
  static async setAuthForAccount(page: Page, credentials: LocalStorageCredentials = null) {
    await page.evaluate(
      ({ credentials }) => {
        // Set all localStorage data dynamically
        if (credentials && typeof credentials === 'object') {
          Object.keys(credentials).forEach(key => {
            if (credentials[key] !== null && credentials[key] !== undefined) {
              localStorage.setItem(key, credentials[key]);
            }
          });
        }
      },
      { credentials }
    );
  }

  /**
   * Set authentication data based on suite name
   * @param page Playwright page instance
   * @param suiteName The test suite name
   * @returns The account key that was used
   */
  static async setAuthForSuite(page: Page, credentials: LocalStorageCredentials = null) {
    const endpoint = WEBSITE_CONFIGS.MEZON.baseURL || '';

    // Login is performed directly on dev, so its existing browser storage is
    // already valid and must not be cleared or overwritten.
    if (isDevEnvironment()) {
      return;
    }

    // Seed storage on a blank same-origin document. Loading the application before
    // injecting credentials starts its unauthenticated bootstrap, whose delayed
    // logout can overwrite the credentials and redirect an otherwise ready page
    // back to the login screen.
    const authBootstrapUrl = new URL('/__e2e_auth_bootstrap__', endpoint).toString();
    await page.route(authBootstrapUrl, route =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><title>E2E auth bootstrap</title>',
      })
    );

    try {
      await page.goto(authBootstrapUrl, { waitUntil: 'domcontentloaded' });
      await this.clearAuth(page);
      await this.setAuthForAccount(page, credentials);
    } finally {
      await page.unroute(authBootstrapUrl);
    }
  }

  /**
   * Clear authentication data
   * @param page Playwright page instance
   */
  static async clearAuth(page: Page) {
    await page.evaluate(() => {
      localStorage.removeItem('persist:auth');
      localStorage.removeItem('persist:wallet');
      // localStorage.removeItem('mezon_session');
      // localStorage.removeItem('mezon_refresh_session');
    });
  }

  static getWorkerIndex(): number {
    const envParallelIndex = process.env.TEST_PARALLEL_INDEX;
    if (envParallelIndex !== undefined) {
      const idx = parseInt(envParallelIndex, 10);
      if (!isNaN(idx)) return idx;
    }

    const envWorkerIndex = process.env.TEST_WORKER_INDEX;
    if (envWorkerIndex !== undefined) {
      const idx = parseInt(envWorkerIndex, 10);
      if (!isNaN(idx)) return idx;
    }

    try {
      const testInfo = test.info();
      if (testInfo) {
        if (typeof testInfo.parallelIndex === 'number') return testInfo.parallelIndex;
        if (typeof testInfo.workerIndex === 'number') return testInfo.workerIndex;
      }
    } catch {
      // test.info() throws when called outside an active test step
    }

    return 0;
  }

  static resolveWorkerCredentials(credentials: MezonCredentials): MezonCredentials {
    if (!credentials?.email) return credentials;

    if (process.env.WORKER_ACCOUNT_ISOLATION === 'false') {
      return credentials;
    }

    const workerIndex = Math.max(0, this.getWorkerIndex());

    const email = credentials.email.toLowerCase();

    // Map each primary account to a dedicated worker pool with existing clans and friends
    const pools: Record<string, MezonCredentials[]> = {
      [AccountCredentials.account1.email.toLowerCase()]: [
        AccountCredentials.account1,
        AccountCredentials.account8,
        AccountCredentials.account4,
        AccountCredentials.account6,
      ],
      [AccountCredentials.account2.email.toLowerCase()]: [
        AccountCredentials.account4,
        AccountCredentials.account6,
        AccountCredentials.account8,
        AccountCredentials.account5,
      ],
      [AccountCredentials.account3.email.toLowerCase()]: [
        AccountCredentials.account3,
        AccountCredentials.account5,
        AccountCredentials.account6,
        AccountCredentials.account4,
        AccountCredentials.account9,
      ],
      [AccountCredentials.account4.email.toLowerCase()]: [
        AccountCredentials.account4,
        AccountCredentials.account6,
        AccountCredentials.account3,
        AccountCredentials.account5,
        AccountCredentials.account9,
      ],
      [AccountCredentials.account5.email.toLowerCase()]: [
        AccountCredentials.account5,
        AccountCredentials.account3,
        AccountCredentials.account6,
        AccountCredentials.account9,
        AccountCredentials.account4,
      ],
      [AccountCredentials.account6.email.toLowerCase()]: [
        AccountCredentials.account6,
        AccountCredentials.account4,
        AccountCredentials.account5,
        AccountCredentials.account3,
        AccountCredentials.account9,
      ],
      [AccountCredentials.account7.email.toLowerCase()]: [
        AccountCredentials.account5,
        AccountCredentials.account9,
        AccountCredentials.account3,
        AccountCredentials.account6,
        AccountCredentials.account4,
      ],
      [AccountCredentials.account8.email.toLowerCase()]: [
        AccountCredentials.account8,
        AccountCredentials.account1,
        AccountCredentials.account5,
        AccountCredentials.account6,
      ],
      [AccountCredentials.account9.email.toLowerCase()]: [
        AccountCredentials.account9,
        AccountCredentials.account3,
        AccountCredentials.account5,
        AccountCredentials.account6,
        AccountCredentials.account4,
      ],
    };

    const targetPool = pools[email];
    if (targetPool && targetPool.length > 0) {
      return targetPool[workerIndex % targetPool.length];
    }

    return credentials;
  }

  static getStoragePathForCredentials(credentials: MezonCredentials): string | null {
    if (!credentials?.email) return null;
    for (const [key, creds] of Object.entries(AccountCredentials)) {
      if (creds.email.toLowerCase() === credentials.email.toLowerCase()) {
        return path.join(AUTH_DIR, `${key}.json`);
      }
    }
    const safeKey = credentials.email.replace(/[^a-zA-Z0-9]/g, '_');
    return path.join(AUTH_DIR, `${safeKey}.json`);
  }

  static isStorageStateValid(
    authFilePath: string,
    maxAgeMinutes: number = MAX_CACHE_AGE_MINUTES
  ): boolean {
    if (!fs.existsSync(authFilePath)) return false;
    try {
      const stat = fs.statSync(authFilePath);
      const ageMinutes = (Date.now() - stat.mtimeMs) / (1000 * 60);
      if (ageMinutes >= maxAgeMinutes) return false;
      const content = JSON.parse(fs.readFileSync(authFilePath, 'utf-8'));
      return Boolean(content.cookies?.length > 0 && content.origins?.length > 0);
    } catch {
      return false;
    }
  }

  static clearCachedStorageStates(): void {
    if (!fs.existsSync(AUTH_DIR)) return;
    for (const entry of fs.readdirSync(AUTH_DIR)) {
      if (entry.endsWith('.json') || entry.endsWith('.lock')) {
        try {
          fs.rmSync(path.join(AUTH_DIR, entry), { force: true });
        } catch {}
      }
    }
  }

  private static getWarmupAttemptedKeys(): Set<string> {
    try {
      if (!fs.existsSync(WARMUP_ATTEMPTED_FILE)) return new Set();
      const data = JSON.parse(fs.readFileSync(WARMUP_ATTEMPTED_FILE, 'utf-8'));
      return new Set(Array.isArray(data) ? data : []);
    } catch {
      return new Set();
    }
  }

  private static markWarmupAttempted(accountKey: string): void {
    try {
      if (!fs.existsSync(AUTH_DIR)) {
        fs.mkdirSync(AUTH_DIR, { recursive: true });
      }
      const keys = this.getWarmupAttemptedKeys();
      keys.add(accountKey);
      fs.writeFileSync(WARMUP_ATTEMPTED_FILE, JSON.stringify([...keys]));
    } catch {}
  }

  private static isRateLimitCooldownActive(): boolean {
    try {
      if (!fs.existsSync(WARMUP_COOLDOWN_FILE)) return false;
      const data = JSON.parse(fs.readFileSync(WARMUP_COOLDOWN_FILE, 'utf-8'));
      return typeof data?.until === 'number' && Date.now() < data.until;
    } catch {
      return false;
    }
  }

  private static setRateLimitCooldown(cooldownMs: number = RATE_LIMIT_COOLDOWN_MS): void {
    try {
      if (!fs.existsSync(AUTH_DIR)) {
        fs.mkdirSync(AUTH_DIR, { recursive: true });
      }
      fs.writeFileSync(WARMUP_COOLDOWN_FILE, JSON.stringify({ until: Date.now() + cooldownMs }));
    } catch {}
  }

  private static async withFileLock<T>(
    lockFilePath: string,
    fn: () => Promise<T>,
    options: { skipIfLocked?: boolean; waitTimeoutMs?: number } = {}
  ): Promise<{ acquired: boolean; result?: T }> {
    const { skipIfLocked = false, waitTimeoutMs = 60_000 } = options;
    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    const deadline = Date.now() + waitTimeoutMs;
    let lockFd: number | null = null;

    while (lockFd === null) {
      try {
        lockFd = fs.openSync(lockFilePath, 'wx');
        fs.writeFileSync(lockFd, `${process.pid}:${Date.now()}`);
      } catch (err: unknown) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code !== 'EEXIST') {
          throw err;
        }
        try {
          const stat = fs.statSync(lockFilePath);
          if (Date.now() - stat.mtimeMs > STALE_LOCK_MS) {
            fs.rmSync(lockFilePath, { force: true });
            continue;
          }
        } catch {}

        if (skipIfLocked || Date.now() >= deadline) {
          return { acquired: false };
        }
        await sleep(250);
      }
    }

    try {
      const result = await fn();
      return { acquired: true, result };
    } finally {
      try {
        fs.closeSync(lockFd);
      } catch {}
      try {
        fs.rmSync(lockFilePath, { force: true });
      } catch {}
    }
  }

  static async authenticateAndSaveStorageState(
    browser: Browser,
    accountKey: string,
    credentials: MezonCredentials,
    authFilePath: string = path.join(AUTH_DIR, `${accountKey}.json`)
  ): Promise<{ ok: boolean; rateLimited: boolean }> {
    if (!browser.isConnected()) return { ok: false, rateLimited: false };

    const lockResult = await this.withFileLock(`${authFilePath}.lock`, async () => {
      if (this.isStorageStateValid(authFilePath)) {
        return { ok: true, rateLimited: false };
      }

      let context;
      try {
        console.log(`[auth] Authenticating ${accountKey} (${credentials.email})...`);
        context = await browser.newContext();
        const page = await context.newPage();
        const loginPage = new LoginPage(page);
        await loginPage.loginWithPassword(credentials.email, credentials.password);
        await context.storageState({ path: authFilePath });
        console.log(`[auth] ✓ Saved storageState for ${accountKey}`);
        return { ok: true, rateLimited: false };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const rateLimited =
          message.includes('HTTP 429') || message.includes('Too many verification attempts');
        console.warn(`[auth] ✗ Failed to pre-authenticate ${accountKey}:`, err);
        return { ok: false, rateLimited };
      } finally {
        if (context) {
          await context.close().catch(() => {});
        }
      }
    });

    return lockResult.result ?? { ok: false, rateLimited: false };
  }

  static async warmupAccounts(
    browser: Browser,
    options: {
      maxCount?: number;
      delayMs?: number;
      logPrefix?: string;
      accountKeys?: string[];
      skipAttempted?: boolean;
    } = {}
  ): Promise<number> {
    if (!browser?.isConnected()) return 0;

    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    const maxCount = options.maxCount ?? PREAUTH_ACCOUNTS.length;
    const delayMs = options.delayMs ?? parsePositiveInt(process.env.AUTH_LOGIN_DELAY_MS, 5000);
    const prefix = options.logPrefix ?? '[auth.warmup]';

    const requestedSet =
      options.accountKeys && options.accountKeys.length > 0 ? new Set(options.accountKeys) : null;
    const sourceAccounts = requestedSet
      ? PREAUTH_ACCOUNTS.filter(account => requestedSet.has(account.key))
      : PREAUTH_ACCOUNTS;

    const attempted = options.skipAttempted ? this.getWarmupAttemptedKeys() : null;
    const pendingAccounts = sourceAccounts.filter(account => {
      if (attempted?.has(account.key)) return false;
      const authFile = path.join(AUTH_DIR, `${account.key}.json`);
      return !this.isStorageStateValid(authFile);
    });

    if (pendingAccounts.length === 0 || maxCount <= 0) {
      return 0;
    }

    const batch = pendingAccounts.slice(0, maxCount);
    console.log(
      `${prefix} Logging in ${batch.length}/${pendingAccounts.length} remaining account(s): ${batch.map(a => a.key).join(', ')}`
    );

    let loggedInCount = 0;
    for (let i = 0; i < batch.length; i++) {
      if (!browser.isConnected()) break;
      const account = batch[i];
      const authFile = path.join(AUTH_DIR, `${account.key}.json`);
      const { ok, rateLimited } = await this.authenticateAndSaveStorageState(
        browser,
        account.key,
        account.creds,
        authFile
      );
      if (ok) {
        loggedInCount++;
      } else {
        if (options.skipAttempted) {
          this.markWarmupAttempted(account.key);
        }
        if (rateLimited) {
          const cooldownMs = parsePositiveInt(
            process.env.AUTH_RATE_LIMIT_COOLDOWN_MS,
            RATE_LIMIT_COOLDOWN_MS
          );
          console.warn(
            `${prefix} Rate limit detected; pausing warmup for ${Math.round(cooldownMs / 1000)}s`
          );
          this.setRateLimitCooldown(cooldownMs);
          break;
        }
      }
      if (i < batch.length - 1 && delayMs > 0) {
        await sleep(delayMs);
      }
    }

    return loggedInCount;
  }

  static async warmupNextAccounts(
    browser: Browser | null | undefined,
    batchSize: number = process.env.AUTH_BATCH_SIZE === '0'
      ? 0
      : parsePositiveInt(process.env.AUTH_BATCH_SIZE, 2)
  ): Promise<void> {
    if (!browser || !browser.isConnected() || process.env.FAST_AUTH === 'false' || batchSize <= 0) {
      return;
    }

    if (this.isRateLimitCooldownActive()) {
      return;
    }

    const attempted = this.getWarmupAttemptedKeys();
    const hasPending = PREAUTH_ACCOUNTS.some(account => {
      if (attempted.has(account.key)) return false;
      const authFile = path.join(AUTH_DIR, `${account.key}.json`);
      return !this.isStorageStateValid(authFile);
    });
    if (!hasPending) return;

    const warmupLock = path.join(AUTH_DIR, '.warmup.lock');
    await this.withFileLock(
      warmupLock,
      async () => {
        await this.warmupAccounts(browser, {
          maxCount: batchSize,
          logPrefix: '[auth.post-test]',
          skipAttempted: true,
        });
      },
      { skipIfLocked: true }
    );
  }

  static async injectStorageState(page: Page, authFilePath: string): Promise<boolean> {
    try {
      if (!fs.existsSync(authFilePath)) return false;
      const authData = JSON.parse(fs.readFileSync(authFilePath, 'utf-8'));
      if (authData.cookies && Array.isArray(authData.cookies)) {
        await page.context().addCookies(authData.cookies);
      }
      if (authData.origins && authData.origins.length > 0) {
        const originData = authData.origins[0];
        if (originData.localStorage && Array.isArray(originData.localStorage)) {
          const targetOrigin = typeof originData.origin === 'string' ? originData.origin : '';
          await page.addInitScript(
            ({ storageItems, expectedOrigin }) => {
              if (!window.location.origin || window.location.origin === 'null') return;
              if (expectedOrigin && window.location.origin !== expectedOrigin) return;
              try {
                // Inject once per tab session so page.reload() preserves in-test localStorage changes
                if (window.sessionStorage.getItem('__e2e_ls_injected') === '1') return;
                window.sessionStorage.setItem('__e2e_ls_injected', '1');
              } catch {}
              for (const item of storageItems) {
                try {
                  window.localStorage.setItem(item.name, item.value);
                } catch {}
              }
            },
            { storageItems: originData.localStorage, expectedOrigin: targetOrigin }
          );

          if (page.url() !== 'about:blank' && page.url().includes('mezon')) {
            await page
              .evaluate(storageItems => {
                try {
                  window.sessionStorage.setItem('__e2e_ls_injected', '1');
                } catch {}
                for (const item of storageItems) {
                  try {
                    window.localStorage.setItem(item.name, item.value);
                  } catch {}
                }
              }, originData.localStorage)
              .catch(() => {});
          }
        }
      }
      return true;
    } catch (err) {
      console.warn(`Failed to inject storage state from ${authFilePath}:`, err);
      return false;
    }
  }

  private static async tryInjectCachedAuth(
    page: Page,
    authFilePath: string,
    targetUrl?: string
  ): Promise<boolean> {
    if (!fs.existsSync(authFilePath)) return false;
    const injected = await this.injectStorageState(page, authFilePath);
    if (!injected) return false;
    const destination = targetUrl || `${WEBSITE_CONFIGS.MEZON.baseURL}/chat/friends`;
    if (page.url() === 'about:blank') {
      try {
        await page.goto(destination, { waitUntil: 'domcontentloaded' });
        await new LoginPage(page).waitForAuthenticatedAppReady();
      } catch (err) {
        console.warn(
          `[auth] Cached session in ${path.basename(authFilePath)} was rejected or expired; clearing stale cache for fresh login:`,
          err
        );
        try {
          fs.rmSync(authFilePath, { force: true });
        } catch {}
        await page
          .context()
          .clearCookies()
          .catch(() => {});
        await page
          .evaluate(() => {
            try {
              localStorage.clear();
              sessionStorage.clear();
            } catch {}
          })
          .catch(() => {});
        return false;
      }
    }
    return true;
  }

  static async setupAuthWithEmailPassword(
    page: Page,
    credentials: MezonCredentials,
    targetUrl?: string
  ) {
    const resolvedCredentials = this.resolveWorkerCredentials(credentials);
    const authFilePath = this.getStoragePathForCredentials(resolvedCredentials);
    const useFastAuth = process.env.FAST_AUTH !== 'false';

    if (
      useFastAuth &&
      authFilePath &&
      (await this.tryInjectCachedAuth(page, authFilePath, targetUrl))
    ) {
      return {};
    }

    const loginPage = new LoginPage(page);
    if (useFastAuth && authFilePath) {
      const lockOutcome = await this.withFileLock(`${authFilePath}.lock`, async () => {
        if (fs.existsSync(authFilePath)) {
          return true;
        }
        await loginPage.loginWithPassword(resolvedCredentials.email, resolvedCredentials.password);
        try {
          const dir = path.dirname(authFilePath);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          await page.context().storageState({ path: authFilePath });
        } catch (e) {
          console.warn('Failed to save storageState:', e);
        }
        return false;
      });

      if (
        lockOutcome.result === true &&
        (await this.tryInjectCachedAuth(page, authFilePath, targetUrl))
      ) {
        return {};
      }
    } else {
      await loginPage.loginWithPassword(resolvedCredentials.email, resolvedCredentials.password);

      if (authFilePath) {
        try {
          const dir = path.dirname(authFilePath);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          await page.context().storageState({ path: authFilePath });
        } catch (e) {
          console.warn('Failed to save storageState:', e);
        }
      }
    }

    if (isDevEnvironment()) {
      return {};
    }

    await page.waitForFunction(() => {
      try {
        const persistedAuth = localStorage.getItem('persist:auth');
        if (!persistedAuth) return false;
        const authState = JSON.parse(persistedAuth);
        if (!authState?.session) return false;
        const session = JSON.parse(authState.session);
        return Boolean(session?.session_id);
      } catch {
        return false;
      }
    });

    return await page.evaluate(() => {
      const allLocalStorageData: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          allLocalStorageData[key] = localStorage.getItem(key) || '';
        }
      }
      return allLocalStorageData;
    });
  }

  /**
   * Prepare test environment before each test
   * @param page Playwright page instance
   * @param clanUrl URL of the clan to navigate to
   * @param clanName Name of the clan for parameters
   * @param email Email for authentication
   * @param password Password for authentication
   * @param suiteName Test suite name
   * @param parentIssue Parent issue for work item links
   */
  static async prepareBeforeTest(
    page: Page,
    clanUrl: string,
    credentials: LocalStorageCredentials,
    options: { skipReadyCheck?: boolean } = {}
  ) {
    await AuthHelper.setAuthForSuite(page, credentials);
    let navigated = false;
    if (page.url() !== clanUrl && !page.url().includes(clanUrl)) {
      await page.goto(clanUrl, { waitUntil: 'domcontentloaded' });
      navigated = true;
    }
    if (!options.skipReadyCheck || navigated) {
      await new LoginPage(page).waitForAuthenticatedAppReady();
    }
    if (clanUrl && clanUrl.includes('/clans/') && !page.url().includes('/clans/')) {
      await page.goto(clanUrl, { waitUntil: 'domcontentloaded' });
    }

    const clanSelector = new ClanSelector(page);
    try {
      const dismissBtn = page
        .locator('button:has-text("Go to Friend Page")')
        .or(clanSelector.permissionModal.cancel)
        .or(page.locator('button:has-text("Cancel")'))
        .first();
      if (await dismissBtn.isVisible({ timeout: 300 }).catch(() => false)) {
        await dismissBtn.click({ force: true });
        console.log('Dismissed modal before test');
      }
    } catch {
      // Ignored if modal does not appear
    }
  }

  static async logout(page: Page, waitBeforeNextTest: boolean = false) {
    const skipUiLogout = process.env.SKIP_UI_LOGOUT !== 'false';
    if (!skipUiLogout) {
      const profilePage = new ProfilePage(page);
      const logoutSuccess = await profilePage.clickLogout();

      if (!logoutSuccess) {
        console.warn('Logout encountered issues - ensuring session cleanup');
      }
    }

    try {
      await page.context().clearCookies();
      await page
        .evaluate(() => {
          try {
            localStorage.clear();
            sessionStorage.clear();
          } catch {}
        })
        .catch(() => {});
    } catch {
      // Ignored if page/context is already closed
    }

    if (waitBeforeNextTest && !skipUiLogout) {
      const testGapMs = Number.parseInt(process.env.TEST_GAP_MS || '0', 10);
      if (Number.isFinite(testGapMs) && testGapMs > 0) {
        console.log(`Waiting ${testGapMs}ms before the next test...`);
        await new Promise(resolve => setTimeout(resolve, testGapMs));
      }
    }

    try {
      await this.warmupNextAccounts(page.context().browser());
    } catch (err) {
      console.warn('[auth.post-test] Warmup skipped due to error:', err);
    }
  }
}
