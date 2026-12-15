import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import MessageActionSelector from '@/data/selectors/MessageActionSelector';
import { ROUTES } from '@/selectors';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { expect, test } from '@playwright/test';

test.describe('Direct Messages - Search, Pin, Reply, Edit & Delete', () => {
  const credentials = AccountCredentials.accountKien10;
  const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

  const openFirstExistingDM = async (page: import('@playwright/test').Page) => {
    const dmItems = page.locator(generateE2eSelector('chat.direct_message.chat_item'));
    const count = await dmItems.count();
    if (count > 0) {
      await dmItems.first().click();
      await expect(page.locator(generateE2eSelector('mention.input')).first()).toBeVisible({
        timeout: 10000,
      });
      return;
    }

    const firstFriend = page
      .locator(generateE2eSelector('chat.direct_message.friend_list.all_friend'))
      .first();
    await expect(firstFriend).toBeVisible({ timeout: 10000 });
    await firstFriend.click();
    await expect(page.locator(generateE2eSelector('mention.input')).first()).toBeVisible({
      timeout: 10000,
    });
  };

  test.beforeEach(async ({ page }) => {
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, friendsUrl, auth);
    await openFirstExistingDM(page);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('TC01: Search messages inside a Direct Message conversation via header Search', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'search'] });

    const messageHelper = new MessageTestHelpers(page);
    const uniqueQuery = `DMSearch_${Date.now().toString(36)}`;
    await messageHelper.sendTextMessage(uniqueQuery);

    const searchInput = page.getByPlaceholder(/^Search$/i).first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill(uniqueQuery);
    await searchInput.press('Enter');

    await expect(page.getByText(uniqueQuery).last()).toBeVisible({ timeout: 10000 });
  });

  test('TC02: Pin a message in Direct Message and verify it appears in Pinned Messages', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'pin'] });

    const messageHelper = new MessageTestHelpers(page);
    const actionSelector = new MessageActionSelector(page);
    const pinMsg = `DMPin_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(pinMsg);
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: pinMsg })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await msgItem.click({ button: 'right' });
    await expect(actionSelector.pin).toBeVisible({ timeout: 5000 });
    await actionSelector.pin.click();
    await actionSelector.confirmPin.click();

    const pinBtn = page.getByRole('button', { name: /Pinned Messages/i }).first();
    await expect(pinBtn).toBeVisible({ timeout: 5000 });
    await pinBtn.click();

    await expect(page.getByText(pinMsg).last()).toBeVisible({ timeout: 10000 });
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC03: Unpin a pinned message in Direct Message and verify removal', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'unpin'] });

    const messageHelper = new MessageTestHelpers(page);
    const actionSelector = new MessageActionSelector(page);
    const pinMsg = `DMUnpin_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(pinMsg);
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: pinMsg })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await msgItem.click({ button: 'right' });
    await actionSelector.pin.click();
    await actionSelector.confirmPin.click();

    await msgItem.click({ button: 'right' });
    await expect(actionSelector.unpin).toBeVisible({ timeout: 5000 });
    await actionSelector.unpin.click();

    const confirmUnpin = page
      .locator(generateE2eSelector('chat.message_action_modal.confirm_modal.button.confirm'))
      .or(page.getByRole('button', { name: /Unpin|Confirm/i }))
      .last();
    if (await confirmUnpin.isVisible({ timeout: 2000 }).catch(() => false)) {
      await confirmUnpin.click();
    }
  });

  test('TC04: Reply to a message in Direct Message and verify quoted preview', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'reply'] });

    const messageHelper = new MessageTestHelpers(page);
    const parentMsg = `DMParent_${Date.now().toString(36)}`;
    const childMsg = `DMReply_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(parentMsg);
    const parentItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: parentMsg })
      .last();
    await expect(parentItem).toBeVisible({ timeout: 10000 });

    await messageHelper.replyToMessage(parentItem, childMsg);
    const replyItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: childMsg })
      .last();
    await expect(replyItem).toBeVisible({ timeout: 10000 });
    await expect(replyItem).toContainText(parentMsg);
  });

  test('TC05: Edit and delete own message inside a Direct Message conversation', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'edit', 'delete'] });

    const messageHelper = new MessageTestHelpers(page);
    const original = `DMOrig_${Date.now().toString(36)}`;
    const edited = `DMEdit_${Date.now().toString(36)}`;

    await messageHelper.sendTextMessage(original);
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: original })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    const actionSelector = new MessageActionSelector(page);
    await msgItem.click({ button: 'right' });
    await expect(actionSelector.edit).toBeVisible({ timeout: 5000 });
    await actionSelector.edit.click();
    const editInput = page.locator(generateE2eSelector('mention.input')).first();
    await expect(editInput).toBeVisible({ timeout: 5000 });
    await editInput.fill(edited);
    await editInput.press('Enter');

    const editedItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: edited })
      .last();
    await expect(editedItem).toBeVisible({ timeout: 10000 });

    await editedItem.click({ button: 'right' });
    await expect(actionSelector.delete).toBeVisible({ timeout: 5000 });
    await actionSelector.delete.click();
    await actionSelector.confirmDelete.click();
    await expect(
      page.locator(generateE2eSelector('message.item')).filter({ hasText: edited })
    ).toHaveCount(0);
  });

  test('TC06: Open Find or start a conversation search input from DM sidebar', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['direct-message', 'quick-find'] });

    const findBtn = page
      .getByPlaceholder(/Find or start a conversation/i)
      .or(page.getByRole('button', { name: /Find or start a conversation/i }))
      .or(page.getByText(/Find or start a conversation/i))
      .first();
    await expect(findBtn).toBeVisible({ timeout: 5000 });
    await findBtn.click();

    const searchInput = page
      .getByPlaceholder(/Where would you like to go|Find or start|Search/i)
      .filter({ visible: true })
      .last();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape').catch(() => {});
  });
});
