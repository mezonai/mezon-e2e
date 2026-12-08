import { AuthHelper } from '@/utils/authHelper';
import { test as setup } from '@playwright/test';

const DEFAULT_INITIAL_AUTH_COUNT = 2;

const getInitialAuthCount = (): number => {
  const parsed = Number.parseInt(process.env.AUTH_INITIAL_COUNT || '', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_INITIAL_AUTH_COUNT;
};

const getInitialAccountKeys = (): string[] | undefined => {
  const raw = process.env.AUTH_INITIAL_ACCOUNTS?.trim();
  if (!raw) return undefined;
  const keys = raw
    .split(',')
    .map(k => k.trim())
    .filter(Boolean);
  return keys.length > 0 ? keys : undefined;
};

setup('Authenticate initial accounts and generate storageState', async ({ browser }) => {
  setup.setTimeout(300 * 1000);

  if (process.env.FORCE_AUTH) {
    AuthHelper.clearCachedStorageStates();
  }

  const accountKeys = getInitialAccountKeys();
  const initialCount = accountKeys ? accountKeys.length : getInitialAuthCount();
  await AuthHelper.warmupAccounts(browser, {
    maxCount: initialCount,
    accountKeys,
    logPrefix: '[auth.setup]',
  });
});
