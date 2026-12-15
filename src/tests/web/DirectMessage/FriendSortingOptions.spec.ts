import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { ROUTES } from '@/selectors';
import { AuthHelper } from '@/utils/authHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { expect, test } from '@playwright/test';

test.describe('Friends page - least interacted and descending name sort options', () => {
  const credentials = AccountCredentials.accountKien10;
  const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  test.beforeEach(async ({ page }) => {
    const authenticatedCredentials = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, friendsUrl, authenticatedCredentials);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('least interacted sort can be selected and remains selected after the menu closes', async ({
    page,
  }) => {
    await page.goto(friendsUrl, { waitUntil: 'domcontentloaded' });

    const sortButton = page.locator('[data-e2e="friend_page-button-sort"]');
    await expect(sortButton).toBeVisible({ timeout: 10000 });

    // Create a controlled interaction order with two existing friends. Least-interacted
    // reverses their direct-message order, so the older interaction must appear first.
    await sortButton.click();
    await page
      .getByRole('radio')
      .filter({ hasText: /^Recent$|Friends with Recent Interaction/i })
      .first()
      .click();

    const friendRows = page.locator(
      generateE2eSelector('chat.direct_message.friend_list.all_friend')
    );
    await friendRows
      .first()
      .waitFor({ state: 'visible', timeout: 5000 })
      .catch(() => undefined);
    if ((await friendRows.count()) === 0) {
      test.skip(true, 'Sorting order needs at least two confirmed friends.');
    }
    const interactionTargets: string[] = [];
    for (let index = 0; index < (await friendRows.count()); index += 1) {
      const row = friendRows.nth(index);
      if ((await row.locator('button').count()) < 2) continue;
      const name = (
        await row.locator(generateE2eSelector('base_profile.display_name')).innerText()
      ).trim();
      if (name && !interactionTargets.includes(name)) interactionTargets.push(name);
      if (interactionTargets.length === 2) break;
    }
    test.skip(interactionTargets.length < 2, 'Sorting order needs at least two confirmed friends.');
    expect(interactionTargets).toHaveLength(2);

    const messageHelpers = new MessageTestHelpers(page);
    for (const name of interactionTargets) {
      const row = friendRows.filter({ hasText: name }).first();
      await expect(row).toBeVisible();
      await row.locator('div.cursor-pointer').first().click();
      await expect(page.locator(generateE2eSelector('mention.input')).first()).toBeVisible({
        timeout: 10000,
      });
      await messageHelpers.sendTextMessage(`FriendSort_${Date.now().toString(36)}_${name}`);
      await page.goto(friendsUrl, { waitUntil: 'domcontentloaded' });
      await expect(sortButton).toBeVisible({ timeout: 10000 });
    }

    await sortButton.click();

    const leastOption = page.getByRole('radio').filter({ hasText: /least/i });
    await expect(leastOption).toBeVisible();
    await leastOption.click();

    await expect(sortButton).toHaveAttribute('aria-expanded', 'false');
    await sortButton.click();
    await expect(page.getByRole('radio').filter({ hasText: /least/i })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    await sortButton.click();
    await expect(page.getByText(/^Recent$|^Others$/i)).toHaveCount(0);

    const list = friendRows
      .first()
      .locator('xpath=ancestor::div[contains(@class, "thread-scroll")][1]');
    const dimensions = await list.evaluate(element => ({
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    }));
    const positions = new Map<string, number>();
    const step = Math.max(100, dimensions.clientHeight - 80);
    for (let top = 0; top <= dimensions.scrollHeight; top += step) {
      await list.evaluate((element, scrollTop) => {
        element.scrollTop = scrollTop;
      }, top);
      await page.waitForTimeout(80);
      const visibleRows = await friendRows.evaluateAll(elements =>
        elements.map(element => ({
          name: element
            .querySelector<HTMLElement>('[data-e2e="base_profile-display_name"]')
            ?.innerText.trim(),
          index: Number(element.closest('[data-index]')?.getAttribute('data-index')),
        }))
      );
      for (const row of visibleRows) {
        if (row.name && interactionTargets.includes(row.name)) positions.set(row.name, row.index);
      }
    }
    const olderInteractionPosition = positions.get(interactionTargets[0]);
    const newerInteractionPosition = positions.get(interactionTargets[1]);
    expect(olderInteractionPosition).toBeDefined();
    expect(newerInteractionPosition).toBeDefined();
    expect(olderInteractionPosition!).toBeLessThan(newerInteractionPosition!);
  });

  test('name-desc sort can be selected and remains selected after the menu closes', async ({
    page,
  }) => {
    await page.goto(friendsUrl, { waitUntil: 'domcontentloaded' });

    const sortButton = page.locator('[data-e2e="friend_page-button-sort"]');
    const friends = page
      .locator(generateE2eSelector('chat.direct_message.friend_list.all_friend'))
      .locator(generateE2eSelector('base_profile.display_name'));
    await expect(sortButton).toBeVisible({ timeout: 10000 });
    await sortButton.click();

    const descendingOption = page.getByRole('radio').filter({ hasText: /descending|z.*a/i });
    await expect(descendingOption).toBeVisible();
    await descendingOption.click();

    await expect(sortButton).toHaveAttribute('aria-expanded', 'false');
    await sortButton.click();
    await expect(page.getByRole('radio').filter({ hasText: /descending|z.*a/i })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    await sortButton.click();
    const displayedNames = (await friends.allTextContents())
      .map(name => name.trim())
      .filter(Boolean);
    test.skip(
      displayedNames.length < 2,
      'At least two friend rows are needed to compare sort order.'
    );
    expect(displayedNames).toEqual([...displayedNames].sort((a, b) => b.localeCompare(a)));
  });
});
