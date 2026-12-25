import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { expect, test } from '@/fixtures/dual.fixture';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ROUTES } from '@/selectors';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { setupDualUsersSequentially } from '@/utils/dualTestHelper';
import joinUrlPaths from '@/utils/joinUrlPaths';

const ownerAccount = AccountCredentials.accountKien1;
const firstJoinerAccount = AccountCredentials.accountKien2;
const rejectedJoinerAccount = AccountCredentials.accountKien3;
const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

test.describe.skip(
  'Clan invite link - one-use limit (ModalInvite removed use-limit/expiry dropdowns in Mezon)',
  () => {
    test('first invited user joins, subsequent user is refused', async ({ dual, browser }) => {
      const { pageA, pageB } = dual;
      const clanFactory = new ClanFactory();
      const clanOwner = new ClanPage(pageA);
      const firstJoiner = new ClanPage(pageB);
      const contextC = await browser.newContext({ ignoreHTTPSErrors: true });
      const pageC = await contextC.newPage();

      try {
        await setupDualUsersSequentially(dual, ownerAccount, firstJoinerAccount, friendsUrl);
        const authC = await AuthHelper.setupAuthWithEmailPassword(pageC, rejectedJoinerAccount);
        await AuthHelper.prepareBeforeTest(pageC, friendsUrl, authC);
        await clanFactory.setupClan(ClanSetupHelper.configs.clanManagement2, pageA);
        const clanUrl = clanFactory.getClanUrl();

        await clanOwner.clickButtonInvitePeopleFromMenu();
        const inviteModal = await clanOwner.getModalInviteContainer();
        await expect(inviteModal).toBeVisible({ timeout: 10000 });

        const inviteInput = inviteModal.locator('input[readonly]').first();
        await expect(inviteInput).toHaveValue(
          /https?:\/\/(?:.+\/invite\/|shorten[^/]*\.[^/]+\/\S+)/i,
          { timeout: 10000 }
        );
        const defaultInviteUrl = await inviteInput.inputValue();
        const usesSelector = inviteModal
          .locator('select, [role="combobox"], button')
          .filter({ hasText: /1 use|10 uses|no limit/i })
          .last();
        await expect(usesSelector).toBeVisible({ timeout: 5000 });
        await usesSelector.click();
        const oneUseOption = pageA.getByText(/^1 use$/i).last();
        await expect(oneUseOption).toBeVisible();
        await oneUseOption.click();

        await expect(inviteInput).not.toHaveValue(defaultInviteUrl, { timeout: 10000 });
        await expect(inviteInput).toHaveValue(
          /https?:\/\/(?:.+\/invite\/|shorten[^/]*\.[^/]+\/\S+)/i,
          { timeout: 10000 }
        );
        const inviteUrl = await inviteInput.inputValue();
        expect(inviteUrl).toMatch(/https?:\/\/(?:.+\/invite\/|shorten[^/]*\.[^/]+\/\S+)/i);

        await firstJoiner.joinClanByUrlInvite(inviteUrl);
        const clanId = clanUrl.match(/\/chat\/clans\/([^/]+)/)?.[1];
        expect(clanId).toBeTruthy();
        await expect(pageB).toHaveURL(new RegExp(`/chat/clans/${clanId}`));

        await pageC.goto(inviteUrl, { waitUntil: 'domcontentloaded' });
        await expect(
          pageC
            .getByText(
              /expired|already used|invalid invite|limit reached|cannot join|no longer valid/i
            )
            .first()
        ).toBeVisible({ timeout: 10000 });
        await expect(pageC).not.toHaveURL(new RegExp(`/chat/clans/${clanId}`));
      } finally {
        await clanFactory.cleanupClan(pageA).catch(() => {});
        await Promise.allSettled([
          AuthHelper.logout(pageA),
          AuthHelper.logout(pageB),
          AuthHelper.logout(pageC),
        ]);
        await contextC.close();
      }
    });

    test('a never-expiring invite link remains valid for multiple users', async ({
      dual,
      browser,
    }) => {
      const { pageA, pageB } = dual;
      const clanFactory = new ClanFactory();
      const clanOwner = new ClanPage(pageA);
      const contextC = await browser.newContext({ ignoreHTTPSErrors: true });
      const pageC = await contextC.newPage();

      try {
        await setupDualUsersSequentially(dual, ownerAccount, firstJoinerAccount, friendsUrl);
        const authC = await AuthHelper.setupAuthWithEmailPassword(pageC, rejectedJoinerAccount);
        await AuthHelper.prepareBeforeTest(pageC, friendsUrl, authC);
        await clanFactory.setupClan(ClanSetupHelper.configs.clanManagement2, pageA);
        await clanOwner.clickButtonInvitePeopleFromMenu();
        const inviteModal = await clanOwner.getModalInviteContainer();
        await expect(inviteModal).toBeVisible({ timeout: 10000 });

        const expirySelector = inviteModal
          .locator('select, [role="combobox"], button')
          .filter({ hasText: /30 minutes|never/i })
          .first();
        const usesSelector = inviteModal
          .locator('select, [role="combobox"], button')
          .filter({ hasText: /1 use|10 uses|no limit/i })
          .last();
        await expirySelector.click();
        await pageA
          .getByText(/^never$/i)
          .last()
          .click();
        await usesSelector.click();
        const tenUsesOption = pageA.getByText(/^10 uses$/i).last();
        if (await tenUsesOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await tenUsesOption.click();
        } else {
          await pageA
            .getByText(/^no limit$/i)
            .last()
            .click();
        }

        const inviteUrl = await inviteModal.locator('input[readonly]').first().inputValue();
        expect(inviteUrl).toMatch(/https?:\/\/(?:.+\/invite\/|shorten[^/]*\.[^/]+\/\S+)/i);
        await new ClanPage(pageB).joinClanByUrlInvite(inviteUrl);
        await new ClanPage(pageC).joinClanByUrlInvite(inviteUrl);

        const clanId = clanFactory.getClanUrl().match(/\/chat\/clans\/([^/]+)/)?.[1];
        expect(clanId).toBeTruthy();
        await expect(pageB).toHaveURL(new RegExp(`/chat/clans/${clanId}`));
        await expect(pageC).toHaveURL(new RegExp(`/chat/clans/${clanId}`));
      } finally {
        await clanFactory.cleanupClan(pageA).catch(() => {});
        await Promise.allSettled([
          AuthHelper.logout(pageA),
          AuthHelper.logout(pageB),
          AuthHelper.logout(pageC),
        ]);
        await contextC.close();
      }
    });
  }
);
