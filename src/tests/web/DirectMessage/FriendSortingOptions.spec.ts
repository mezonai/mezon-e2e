import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AuthHelper } from '@/utils/authHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, type Locator, type Page, test } from '@playwright/test';

async function selectSortOption(
  page: Page,
  sortButton: Locator,
  optionPattern: RegExp
): Promise<void> {
  await sortButton.click();
  const option = page.getByRole('radio').filter({ hasText: optionPattern }).first();
  await expect(option).toBeVisible({ timeout: 5000 });
  await option.click();

  await expect(sortButton).toHaveAttribute('aria-expanded', 'false');
  await sortButton.click();
  await expect(page.getByRole('radio').filter({ hasText: optionPattern }).first()).toHaveAttribute(
    'aria-checked',
    'true'
  );
  await sortButton.click();
}

async function getSortableOthersNames(page: Page): Promise<string[]> {
  const friendRowSelector = generateE2eSelector('chat.direct_message.friend_list.all_friend');
  const displayNameSelector = generateE2eSelector('base_profile.display_name');
  await page
    .locator(friendRowSelector)
    .first()
    .waitFor({ state: 'visible', timeout: 5000 })
    .catch(() => undefined);

  return page.evaluate(
    ({ rowSel, nameSel }) => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>(rowSel));
      if (rows.length === 0) return [];

      const listRoot = rows[0].closest('.thread-scroll') ?? document.body;
      const othersHeader = Array.from(listRoot.querySelectorAll<HTMLElement>('div, span, p')).find(
        el =>
          el.children.length === 0 && /^(Other friends|Others)$/i.test(el.textContent?.trim() ?? '')
      );

      const targetRows = othersHeader
        ? rows.filter(
            row =>
              Boolean(
                othersHeader.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING
              ) && !othersHeader.contains(row)
          )
        : rows;

      return targetRows
        .map(row => row.querySelector<HTMLElement>(nameSel)?.innerText.trim() ?? '')
        .filter(Boolean);
    },
    { rowSel: friendRowSelector, nameSel: displayNameSelector }
  );
}

test.describe('Friends page - recent and name sort options (PR #14405)', () => {
  const credentials = AccountCredentials.accountKien10;
  const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ page }) => {
    const authenticatedCredentials = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, friendsUrl, authenticatedCredentials);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('name-asc and recent sort options can be selected and remain selected after the menu closes', async ({
    page,
  }) => {
    await page.goto(friendsUrl, { waitUntil: 'domcontentloaded' });

    const sortButton = page.locator('[data-e2e="friend_page-button-sort"]');
    await expect(sortButton).toBeVisible({ timeout: 10000 });
    await sortButton.click();

    await expect(page.getByRole('radio').filter({ hasText: /least/i })).toHaveCount(0);
    await expect(
      page.getByRole('radio').filter({ hasText: /Friends with Recent Interaction/i })
    ).toBeVisible();
    await expect(page.getByRole('radio').filter({ hasText: /Name \(A.?Z\)/i })).toBeVisible();
    await expect(page.getByRole('radio').filter({ hasText: /Name \(Z.?A\)/i })).toBeVisible();
    await sortButton.click();

    await selectSortOption(page, sortButton, /Name \(A.?Z\)/i);
    const ascNames = await getSortableOthersNames(page);
    if (ascNames.length >= 2) {
      expect(ascNames).toEqual([...ascNames].sort((a, b) => a.localeCompare(b)));
    }

    await selectSortOption(page, sortButton, /Friends with Recent Interaction/i);
  });

  test('name-desc sort can be selected and remains selected after the menu closes', async ({
    page,
  }) => {
    await page.goto(friendsUrl, { waitUntil: 'domcontentloaded' });

    const sortButton = page.locator('[data-e2e="friend_page-button-sort"]');
    await expect(sortButton).toBeVisible({ timeout: 10000 });

    await selectSortOption(page, sortButton, /descending|Name \(Z.?A\)/i);

    const displayedNames = await getSortableOthersNames(page);
    test.skip(
      displayedNames.length < 2,
      'At least two friend rows in Others section are needed to compare sort order.'
    );
    expect(displayedNames).toEqual([...displayedNames].sort((a, b) => b.localeCompare(a)));
  });
});
