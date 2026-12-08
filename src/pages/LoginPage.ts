import { expect, type Page } from '@playwright/test';
import { MEZON_DEV, WEBSITE_CONFIGS } from '../config/environment';
import { generateE2eSelector } from '../utils/generateE2eSelector';
import { BasePage } from './BasePage';
import { HomePage } from './HomePage';

export class LoginPage extends BasePage {
  private readonly authDiagnostics: string[] = [];

  private selectors = {
    emailInput:
      '#inputIdentifier, input#inputEmail, input[placeholder="Email or phone number"], input[placeholder="Email address"], input[name="email"], input[type="email"]',
    loginButton:
      'button[id="sendOtpBtn"], button:has-text("Verify OTP"), button:has-text("Login"), button:has-text("Đăng nhập"), button[type="submit"], button:has-text("Verify"), button:has-text("Xác nhận"), button[aria-label*="Verify OTP"], button[aria-label*="Verify OTP code"], [data-testid="login-btn"]',

    loginWithPasswordLink:
      '#linkSwitchPassword, a#linkSwitchPassword, a[href$="login_type=password"], a:has-text("Email & Password"), a:has-text("Email and Password")',
    passwordInput: '#passwordId, input[name="login_password"], input[type="password"]',

    loadingSpinner: '.loading, .spinner, [data-testid="loading"]',
    authenticatedApp: `${generateE2eSelector('user_setting.profile.button_setting')}, ${generateE2eSelector('friend_page.tab')}`,
  };

  constructor(page: Page) {
    super(page, WEBSITE_CONFIGS.MEZON.baseURL);

    page.on('requestfailed', request => {
      const errorText = request.failure()?.errorText || 'unknown error';
      if (errorText === 'net::ERR_ABORTED') return;
      const sanitized = this.sanitizeUrl(request.url());
      if (
        sanitized.includes('analytics.google.com') ||
        sanitized.includes('googletagmanager.com') ||
        sanitized.includes('doubleclick.net') ||
        sanitized.includes('google.com/ccm') ||
        sanitized.includes('google.com/rmkt')
      ) {
        return;
      }
      this.addAuthDiagnostic(`request failed: ${request.method()} ${sanitized} (${errorText})`);
    });
    page.on('response', response => {
      if (response.status() >= 400) {
        this.addAuthDiagnostic(
          `HTTP ${response.status()}: ${response.request().method()} ${this.sanitizeUrl(response.url())}`
        );
      }
    });
    page.on('pageerror', error => {
      this.addAuthDiagnostic(`page error: ${error.message}`);
    });
  }

  private addAuthDiagnostic(message: string): void {
    if (this.authDiagnostics.length < 30) {
      this.authDiagnostics.push(message);
    }
  }

  private sanitizeUrl(rawUrl: string): string {
    try {
      const url = new URL(rawUrl);
      return `${url.origin}${url.pathname}`;
    } catch {
      return rawUrl.split('?')[0];
    }
  }

  private async clickLogin(): Promise<void> {
    const currentUrl = this.page.url();
    if (currentUrl.includes('/login/callback')) {
      return;
    }

    const loginButton = this.page.locator(this.selectors.loginButton);

    await loginButton.waitFor({ state: 'visible', timeout: 10000 });
    await loginButton.click();
  }

  private async switchToPasswordLogin(): Promise<void> {
    const passwordLink = this.page.locator(this.selectors.loginWithPasswordLink).first();
    const passwordInput = this.page.locator(this.selectors.passwordInput);

    await expect(async () => {
      if (await passwordInput.isVisible()) {
        return;
      }
      if (await passwordLink.isVisible()) {
        await passwordLink.click({ timeout: 5000 });
      }
      await expect(passwordInput).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 20000, intervals: [1000, 2000] });
  }

  async waitForAuthenticatedAppReady(timeout = 30_000): Promise<void> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await this.page.waitForLoadState('domcontentloaded');

        // The runner reaches dev through VPN, so DOMContentLoaded can fire
        // while session hydration and the application bootstrap are still in
        // progress. An authenticated UI element is the actual readiness signal.
        await this.page
          .locator(this.selectors.loadingSpinner)
          .first()
          .waitFor({ state: 'hidden', timeout: 10_000 })
          .catch(() => {});
        await this.page
          .locator(this.selectors.authenticatedApp)
          .first()
          .waitFor({ state: 'visible', timeout });
        return;
      } catch (error) {
        lastError = error;

        if (attempt === 1) {
          const currentUrl = this.sanitizeUrl(this.page.url());
          if (currentUrl.includes('/authentication/login')) {
            // Still on the auth login page after submitting; reloading the login
            // form will not complete authentication, so fail fast for retry.
            break;
          }
          if (currentUrl.endsWith('/login/callback')) {
            // OAuth authorization codes are single-use. Reloading the callback
            // can submit the same code twice, so give app hydration more time.
            console.warn(
              `Authenticated callback is still processing; waiting longer (${currentUrl})`
            );
          } else {
            console.warn(`Authenticated app was not ready; reloading once (${currentUrl})`);
            await this.page.reload({ waitUntil: 'domcontentloaded' });
          }
        }
      }
    }

    const reason = lastError instanceof Error ? lastError.message : String(lastError);
    let pageNotice = '';
    try {
      const alertText = await this.page
        .locator('[role="alert"], .text-red-500, .error-message, [class*="error"]')
        .first()
        .textContent({ timeout: 500 });
      if (alertText?.trim()) {
        pageNotice = `\nVisible page message: ${alertText.trim().slice(0, 200)}`;
      }
    } catch {}
    const diagnostics =
      this.authDiagnostics.length > 0
        ? `\nAuthentication diagnostics:\n- ${this.authDiagnostics.join('\n- ')}`
        : '\nAuthentication diagnostics: no failed requests, HTTP errors or page errors captured';
    throw new Error(
      `Authenticated app did not become ready at ${this.sanitizeUrl(this.page.url())}: ${reason}${pageNotice}${diagnostics}`
    );
  }

  async loginWithPassword(email: string, password: string): Promise<void> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await this.performPasswordLogin(email, password);
        return;
      } catch (error) {
        lastError = error;
        if (attempt === 2) break;

        const hasRateLimit = this.authDiagnostics.some(d => d.includes('HTTP 429'));
        if (hasRateLimit) {
          console.warn('Login rate-limited (HTTP 429); skipping immediate retry');
          break;
        }
        const retryDelayMs = 3000;
        console.warn(
          `Login callback failed; waiting ${retryDelayMs}ms before starting one fresh authentication flow`
        );
        await this.page.waitForTimeout(retryDelayMs);
        await this.page.context().clearCookies();
        await this.page.goto(MEZON_DEV || '', { waitUntil: 'domcontentloaded' });
        await this.page.evaluate(() => {
          localStorage.clear();
          sessionStorage.clear();
        });
      }
    }

    throw lastError;
  }

  private async performPasswordLogin(email: string, password: string): Promise<void> {
    const homePage = new HomePage(this.page);
    await this.page.goto(MEZON_DEV || '', { waitUntil: 'domcontentloaded' });
    await this.page.waitForTimeout(2000);
    await this.page.reload();
    await homePage.clickLogin();
    await this.page.waitForLoadState('domcontentloaded');
    await this.switchToPasswordLogin();

    await this.page.locator(this.selectors.emailInput).clear();
    await this.page.locator(this.selectors.emailInput).fill(email);

    await this.page.locator(this.selectors.passwordInput).clear();
    await this.page.locator(this.selectors.passwordInput).fill(password);

    await this.clickLogin();
    await this.waitForAuthenticatedAppReady();
  }
}
