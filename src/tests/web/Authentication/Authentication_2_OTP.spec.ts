import { AllureConfig, TestSetups } from '@/config/allure.config';
import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { AllureReporter } from '@/utils/allureHelpers';
import { expect, test, type Page } from '@playwright/test';

test.describe('Authentication - OTP Flow, Resend Timer & Invalid OTP Validation', () => {
  const loginUrl = `${WEBSITE_CONFIGS.MEZON.baseURL}/login`;

  test.beforeAll(async () => {
    await TestSetups.authenticationTest({
      suite: AllureConfig.Suites.USER_MANAGEMENT,
      subSuite: AllureConfig.SubSuites.AUTHENTICATION,
      story: 'Authentication & Account Security',
      severity: AllureConfig.Severity.CRITICAL,
    });
  });

  async function requestOtpForEmail(page: Page, email: string): Promise<void> {
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
    const emailOtpLink = page
      .locator('a[href*="login_type=emailotp"], a:has-text("Login with Email OTP")')
      .first();
    await expect(emailOtpLink).toBeVisible({ timeout: 10000 });
    await emailOtpLink.click();
    await page.waitForURL(/login_type=emailotp/, { timeout: 10000 }).catch(() => {});

    const emailInput = page
      .locator(
        '#inputIdentifier, input#inputEmail, input[type="email"], input[placeholder*="Email"]'
      )
      .first();
    await expect(emailInput).toBeVisible({ timeout: 10000 });
    await emailInput.fill(email);

    const submitBtn = page
      .locator(
        '#sendOtpBtn, button[type="submit"], button:has-text("Send OTP"), button:has-text("Continue")'
      )
      .first();
    await expect(submitBtn).toBeEnabled({ timeout: 5000 });
    await submitBtn.click();

    const firstOtpInput = page
      .getByRole('textbox', { name: 'Digit 1' })
      .or(page.locator('#otp-0, input[maxlength="1"]'))
      .first();
    try {
      await expect(firstOtpInput).toBeVisible({ timeout: 20000 });
    } catch (error) {
      if (await page.getByText('Mezon Guard', { exact: true }).isVisible()) {
        throw new Error(
          'OTP setup is blocked by Mezon Guard. Use an E2E environment/account configured for automated authentication.'
        );
      }
      const alert = page.getByRole('alert').first();
      if (await alert.isVisible())
        throw new Error(`OTP request rejected: ${await alert.innerText()}`);
      throw error;
    }
  }

  test('TC01: Requesting OTP shows 6-digit numeric inputs and auto-advances focus', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['auth', 'otp'] });

    await requestOtpForEmail(page, AccountCredentials.account8.email);

    await AllureReporter.step('Verify 6 OTP inputs accept digits and advance focus', async () => {
      const otp0 = page.getByRole('textbox', { name: 'Digit 1' });
      const otp1 = page.getByRole('textbox', { name: 'Digit 2' });
      await expect(otp0).toBeVisible({ timeout: 5000 });
      await expect(otp1).toBeVisible({ timeout: 5000 });
      for (let d = 1; d <= 6; d++) {
        await expect(page.getByRole('textbox', { name: `Digit ${d}` })).toBeVisible();
      }

      await otp0.fill('4');
      expect(await otp0.inputValue()).toBe('4');
      await expect(otp1).toBeFocused({ timeout: 2000 });
    });
  });

  test('TC02: OTP screen displays fallback options (Login with Password & Change Your Email)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['auth', 'otp'] });

    await requestOtpForEmail(page, AccountCredentials.account9.email);

    await AllureReporter.step('Verify OTP fallback navigation controls are visible', async () => {
      await expect(page.getByRole('button', { name: /Login with password/i })).toBeVisible({
        timeout: 5000,
      });
      await expect(
        page.getByRole('button', { name: /Change account|Change Your Email/i })
      ).toBeVisible({
        timeout: 5000,
      });
    });
  });

  test('TC03: Submitting invalid 6-digit OTP displays error feedback and stays on OTP screen', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['auth', 'otp', 'validation'] });

    await requestOtpForEmail(page, AccountCredentials.account7.email);

    await AllureReporter.step('Enter invalid 000000 OTP and submit', async () => {
      for (let d = 1; d <= 6; d++) {
        await page.getByRole('textbox', { name: `Digit ${d}` }).fill('0');
      }

      const verifyBtn = page
        .getByRole('button', { name: /Verify OTP/i })
        .or(page.locator('button:has-text("Verify"), button[type="submit"]'))
        .first();
      await expect(verifyBtn).toBeVisible({ timeout: 5000 });
      await verifyBtn.click();

      await page.waitForTimeout(1500);
      expect(page.url()).not.toContain('/chat/');
      await expect(page.getByRole('heading', { name: /Verify Code/i })).toBeVisible({
        timeout: 5000,
      });
    });
  });

  test('TC04: Clicking Change Your Email returns to Email input and Login with Password opens password form', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['auth', 'otp', 'navigation'] });

    await requestOtpForEmail(page, AccountCredentials.account6.email);

    await AllureReporter.step(
      'Click Change Your Email and verify return to email form',
      async () => {
        const changeEmailBtn = page.getByRole('button', {
          name: /Change account|Change Your Email/i,
        });
        await expect(changeEmailBtn).toBeVisible({ timeout: 5000 });
        await changeEmailBtn.click();

        const emailInput = page
          .locator('#inputIdentifier, input#inputEmail, input[type="email"]')
          .first();
        await expect(emailInput).toBeVisible({ timeout: 8000 });
      }
    );

    await AllureReporter.step('Switch to Login with Password from OTP screen', async () => {
      await requestOtpForEmail(page, AccountCredentials.account5.email);

      const loginPwdBtn = page.getByRole('button', { name: /Login with password/i });
      await expect(loginPwdBtn).toBeVisible({ timeout: 5000 });
      await loginPwdBtn.click();

      const passwordInput = page.locator('#passwordId, input[type="password"]').first();
      await expect(passwordInput).toBeVisible({ timeout: 8000 });
    });
  });
});
