import { AuthHelper } from '@/utils/authHelper';
import { test as setup } from '@playwright/test';

const DEFAULT_INITIAL_AUTH_COUNT = 4;

const getInitialAuthCount = (): number => {
  const parsed = Number.parseInt(process.env.AUTH_INITIAL_COUNT || '', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_INITIAL_AUTH_COUNT;
};

setup('Authenticate initial accounts and generate storageState', async ({ browser }) => {
  setup.setTimeout(300 * 1000);

  if (process.env.FORCE_AUTH) {
    AuthHelper.clearCachedStorageStates();
  }

  const initialCount = getInitialAuthCount();
  await AuthHelper.warmupAccounts(browser, {
    maxCount: initialCount,
    logPrefix: '[auth.setup]',
  });
});
