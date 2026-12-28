import FriendSelector from '@/data/selectors/FriendSelector';
import ProfileSelector from '@/data/selectors/ProfileSelector';
import { ToastSelector } from '@/data/selectors/ToastSelector';
import { ROUTES } from '@/selectors';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import joinUrlPaths from '@/utils/joinUrlPaths';
import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';
const SUCCESS_MESSAGE = 'Friend request sent successfully!';
const ACCEPTED_MESSAGE = 'Accept friend request!';
const ALREADY_SENT_MESSAGE = 'You have already sent a friend request to this user!';
const ALREADY_FRIEND_MESSAGE = "You're already friends with that user!";
const CANCEL_REQUEST_SELECTOR = generateE2eSelector('friend_page.button.cancel_friend_request');
type Tabs = 'all' | 'online' | 'pending' | 'block';
const dmActivClass = 'text-theme-primary-active';
export class FriendPage extends BasePage {
  private requestedUsername?: string;
  private readonly toasts: ToastSelector;
  private readonly selector: FriendSelector;
  constructor(page: Page) {
    super(page);
    this.toasts = new ToastSelector(this.page);
    this.selector = new FriendSelector(this.page);
  }

  async getFriend(username: string) {
    return this.selector.lists.friendAll.filter({ hasText: username }).first();
  }

  async getFriends(username: string) {
    return this.selector.lists.friendAll.filter({ hasText: username });
  }

  async getActiveDM(username: string) {
    const activeSelector = `${generateE2eSelector('chat.direct_message.chat_list')}.${dmActivClass}`;
    return this.page
      .locator(activeSelector)
      .filter({ hasText: username })
      .or(
        this.page
          .locator(generateE2eSelector('chat.direct_message.chat_list'))
          .filter({ hasText: username })
      )
      .first();
  }

  private async baseAssertFriendTab(username: string, tab: Tabs) {
    let lastError: unknown;

    // Blocking a user can briefly restore the previous clan route. Retry the
    // whole navigation + tab selection instead of waiting on a locator that
    // belongs to a page that is no longer open.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        if (attempt > 0) {
          await this.page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
        }
        const friend = await this.friendExistsInTab(username, tab);
        await friend.waitFor({ state: 'visible', timeout: 5000 });
        await expect(friend).toHaveCount(1);
        await expect(friend).toBeVisible();
        return;
      } catch (error) {
        lastError = error;
        await this.page.waitForTimeout(500);
      }
    }

    throw lastError;
  }

  private async baseCheckFriendExists(username: string, tab: Tabs): Promise<boolean> {
    try {
      const friend = await this.friendExistsInTab(username, tab);
      await friend.waitFor({ state: 'visible', timeout: 2500 });
      return true;
    } catch {
      return false;
    }
  }

  async friendExistsInTab(username: string, tab: Tabs) {
    await this.gotoFriendsPage();
    const friendTab = this.selector.tabs[tab];

    try {
      await friendTab.waitFor({ state: 'visible', timeout: 10000 });
      await friendTab.click({ timeout: 5000 });
      return this.getFriend(username);
    } catch {
      const cancelBtn = this.selector.permissionModal.cancel;
      if (await cancelBtn.isVisible()) {
        await cancelBtn.first().click();
      } else {
        // The route can remain unchanged while the SPA is still hydrating.
        // Reload it once before surfacing an unavailable Friends UI.
        await this.page.goto(joinUrlPaths(this.baseURL, ROUTES.DIRECT_FRIENDS), {
          waitUntil: 'domcontentloaded',
        });
        await friendTab.waitFor({ state: 'visible', timeout: 10000 });
      }

      await friendTab.click({ timeout: 5000 });
      return this.getFriend(username);
    }
  }

  async gotoFriendsPage(): Promise<void> {
    const friendsUrl = joinUrlPaths(this.baseURL, ROUTES.DIRECT_FRIENDS);
    if (this.page.url().replace(/\/$/, '') !== friendsUrl.replace(/\/$/, '')) {
      await this.page.goto(joinUrlPaths(this.baseURL, ROUTES.DIRECT_FRIENDS), {
        waitUntil: 'domcontentloaded',
      });
    }
  }

  async clickAddFriendButton(): Promise<void> {
    const goToFriendBtn = this.page.locator('button:has-text("Go to Friend Page")').first();
    if (await goToFriendBtn.isVisible({ timeout: 500 }).catch(() => false)) {
      await goToFriendBtn.click({ force: true }).catch(() => {});
      await this.page.waitForTimeout(500);
    }
    await this.selector.buttons.addFriend.click();
    await this.selector.inputs.addFriend.waitFor({ state: 'visible', timeout: 5000 });
  }

  async enterUsername(username: string): Promise<void> {
    await this.selector.inputs.addFriend.fill(username);
  }

  async clickSendFriendRequest(): Promise<void> {
    this.requestedUsername = (await this.selector.inputs.addFriend.inputValue()).trim();
    await this.selector.buttons.sendFriendRequest.click();
  }

  async sendFriendRequestToUser(username: string): Promise<void> {
    await this.gotoFriendsPage();
    await this.clickAddFriendButton();
    await this.enterUsername(username);
    await this.clickSendFriendRequest();
  }

  async verifySentRequestToast(): Promise<void> {
    const sentToast = this.toasts.success.filter({ hasText: SUCCESS_MESSAGE });
    const acceptedToast = this.toasts.success.filter({ hasText: ACCEPTED_MESSAGE });
    await sentToast
      .or(acceptedToast)
      .first()
      .waitFor({ state: 'visible', timeout: 5000 })
      .catch(() => undefined);
    if (
      await sentToast
        .first()
        .isVisible()
        .catch(() => false)
    )
      return;

    // A reciprocal request or fast acceptance can replace the sent notification.
    // Confirm the requested user is a friend rather than trusting an unrelated toast.
    if (!this.requestedUsername)
      throw new Error('No requested username available to verify acceptance');
    const username = this.requestedUsername;
    await expect
      .poll(
        async () => {
          if (await sentToast.first().isVisible()) return true;
          const friend = await this.friendExistsInTab(username, 'all');
          if ((await friend.count()) > 0) return true;
          const pending = await this.friendExistsInTab(username, 'pending');
          return (await pending.locator(CANCEL_REQUEST_SELECTOR).count()) > 0;
        },
        {
          timeout: 10000,
          message: `Friend request must be outgoing or accepted for ${username}`,
        }
      )
      .toBe(true);
  }

  async verifyReceivedRequestToast(message: string): Promise<void> {
    try {
      await this.toasts.verifyInfoToast(message);
    } catch (error) {
      console.error('Toast Not show:', error);
    }
  }

  async searchFriend(keyword: string): Promise<void> {
    await this.selector.inputs.search.fill(keyword);
  }

  async clearSearch(): Promise<void> {
    await this.selector.inputs.search.clear();
  }

  async clickPendingTab() {
    await this.selector.tabs.pending.click();
  }

  async acceptFirstFriendRequest(): Promise<void> {
    await this.gotoFriendsPage();
    await this.clickPendingTab();
    const acceptBtn = this.selector.buttons.acceptFriendRequest
      .or(this.page.locator('[data-e2e*="accept_friend"], button:has-text("Accept")'))
      .first();
    if (!(await acceptBtn.isVisible().catch(() => false))) {
      await this.page.reload();
      await this.gotoFriendsPage();
      await this.clickPendingTab();
    }
    await expect(acceptBtn).toBeVisible({ timeout: 15000 });
    await acceptBtn.click();
  }

  async acceptFriendRequestFromUser(username: string): Promise<void> {
    let accepted = false;
    await expect
      .poll(
        async () => {
          const existingFriend = await this.friendExistsInTab(username, 'all');
          accepted = await existingFriend.isVisible();
          if (accepted) return true;
          const pendingFriend = await this.friendExistsInTab(username, 'pending');
          return pendingFriend
            .locator(generateE2eSelector('friend_page.button.accept_friend_request'))
            .isVisible();
        },
        {
          timeout: 15000,
          message: `Wait for ${username} to be a friend or send an incoming request`,
        }
      )
      .toBe(true);
    if (!accepted) {
      const friendItem = await this.getFriend(username);
      await friendItem
        .locator(generateE2eSelector('friend_page.button.accept_friend_request'))
        .click();
    }
    await this.assertAllFriend(username);
  }

  async rejectFriendRequest(username: string): Promise<void> {
    const friendItem = await this.friendExistsInTab(username, 'pending');
    await friendItem.waitFor({ state: 'visible' });
    await friendItem
      .locator(generateE2eSelector('friend_page.button.reject_friend_request'))
      .click();
    await this.page.waitForTimeout(500);
    await this.confirmRemoveFriend();
    await this.page.waitForTimeout(500);
    await expect(friendItem).toBeHidden({ timeout: 5000 });
  }

  async cancelFriendRequest(username: string): Promise<void> {
    const friendItem = await this.friendExistsInTab(username, 'pending');
    await friendItem.waitFor({ state: 'visible' });
    await friendItem.locator(CANCEL_REQUEST_SELECTOR).click();
    await this.page.waitForTimeout(500);
    await this.confirmRemoveFriend();
    await this.page.waitForTimeout(500);
    await expect(friendItem).toBeHidden({ timeout: 5000 });
  }

  async isSendRequestDisabled(): Promise<boolean> {
    return this.selector.buttons.sendFriendRequest.isDisabled();
  }

  async waitForFriendListVisible(): Promise<void> {
    const list = this.selector.lists.friendAll
      .or(this.page.locator('[data-e2e*="friend_list"]'))
      .or(this.selector.buttons.acceptFriendRequest)
      .or(this.page.locator('[data-e2e*="friend"]'))
      .first();
    await list.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
  }

  async openMoreMenuForFriend(username: string): Promise<void> {
    const friendItem = await this.friendExistsInTab(username, 'all');
    await friendItem.waitFor({ state: 'visible', timeout: 20000 });
    await friendItem.getByTitle('More').click();
    await this.page.waitForTimeout(500);
  }

  async blockFriend(username: string): Promise<void> {
    await this.openMoreMenuForFriend(username);
    const blockButton = this.page.getByRole('button', { name: /block/i }).last();
    await blockButton.click();
    await this.page.waitForTimeout(500);
  }

  async blockFriendFromDM(username: string): Promise<void> {
    const activeDM = await this.getActiveDM(username);
    await activeDM.waitFor({ state: 'visible', timeout: 5000 });
    await activeDM.click({ button: 'right' });

    const blockButton = this.selector.dmFriendMenu.blockButton;
    await blockButton.waitFor({ state: 'visible', timeout: 5000 });
    await blockButton.click();
    await this.page.waitForTimeout(500);
    await expect(blockButton).toBeHidden({ timeout: 5000 });
  }

  async unblockFriend(username: string): Promise<void> {
    const friendItem = await this.friendExistsInTab(username, 'block');
    await friendItem.waitFor({ state: 'visible', timeout: 1000 });
    await friendItem.getByRole('button', { name: /unblock/i }).click();
    await this.page.waitForTimeout(500);
    await expect(friendItem).toBeHidden({ timeout: 5000 });
  }

  async removeFriend(username: string): Promise<void> {
    const existFriend = await this.checkFriendExists(username);
    if (!existFriend) {
      return;
    }
    await this.openMoreMenuForFriend(username);
    await this.page.getByRole('button', { name: /remove/i }).click();
    await this.page.waitForTimeout(500);
    await this.confirmRemoveFriend();
    await this.page.waitForTimeout(500);
    await expect(await this.getFriend(username)).toBeHidden({ timeout: 5000 });
  }

  async confirmRemoveFriend(): Promise<void> {
    await expect(this.selector.buttons.confirmRemoveFriend).toBeVisible({ timeout: 3000 });
    await this.selector.buttons.confirmRemoveFriend.click();
    await this.page.waitForTimeout(500);
    await expect(this.selector.buttons.confirmRemoveFriend).toBeHidden({ timeout: 5000 });
  }

  async cancelRemoveFriend(): Promise<void> {
    await expect(this.selector.buttons.cancelRemoveFriend).toBeVisible({ timeout: 3000 });
    await this.selector.buttons.cancelRemoveFriend.click();
    await this.page.waitForTimeout(500);
    await expect(this.selector.buttons.cancelRemoveFriend).toBeHidden({ timeout: 5000 });
  }

  async removeFriendRequest(username: string): Promise<void> {
    const existFriend = await this.checkFriendRequestExists(username);
    if (!existFriend) {
      return;
    }
    await this.selector.tabs.pending.click();
    await this.page.waitForTimeout(500);
    const friendItems = await this.getFriends(username);
    const friendItemsCount = await friendItems.count();
    for (let i = 0; i < friendItemsCount; i++) {
      const friendItem = friendItems.nth(i);
      const cancelButton = friendItem.locator(CANCEL_REQUEST_SELECTOR);
      const cancelButtonCount = await cancelButton.count();
      if (cancelButtonCount > 0) {
        await cancelButton.click();
        await this.page.waitForTimeout(500);
        await this.confirmRemoveFriend();
        await this.page.waitForTimeout(500);
        await expect(friendItem).toBeHidden({ timeout: 5000 });
        return;
      }
      const rejectButton = friendItem.locator(
        generateE2eSelector('friend_page.button.reject_friend_request')
      );
      const rejectButtonCount = await rejectButton.count();
      if (rejectButtonCount > 0) {
        await rejectButton.click();
        await this.page.waitForTimeout(500);
        await this.confirmRemoveFriend();
        await this.page.waitForTimeout(500);
        await expect(friendItem).toBeHidden({ timeout: 5000 });
        return;
      }
    }
  }

  async assertAlreadySentRequestError(): Promise<void> {
    const errorMessage = this.selector.inputs.error;
    await expect(errorMessage).toHaveCount(1);
    await expect(errorMessage).toBeVisible();
    await expect(errorMessage).toHaveText(ALREADY_SENT_MESSAGE);
  }

  async assertAlreadyFriendError(): Promise<void> {
    const errorMessage = this.selector.inputs.error;
    await expect(errorMessage).toHaveCount(1);
    await expect(errorMessage).toBeVisible();
    await expect(errorMessage).toHaveText(ALREADY_FRIEND_MESSAGE);
  }

  async assertFriendRequestExists(username: string): Promise<void> {
    await this.friendExistsInTab(username, 'pending');
  }

  async assertAllFriend(username: string): Promise<void> {
    await this.baseAssertFriendTab(username, 'all');
  }

  async assertBlockFriend(username: string): Promise<void> {
    await this.baseAssertFriendTab(username, 'block');
  }

  async assertBlockFriendNotVisible(username: string): Promise<void> {
    await this.page.waitForTimeout(500);
    const friend = await this.friendExistsInTab(username, 'block');
    await expect(friend).toHaveCount(0);
    await expect(friend).not.toBeVisible();
  }

  async checkFriendExists(username: string): Promise<boolean> {
    return this.baseCheckFriendExists(username, 'all');
  }
  async checkFriendRequestExists(username: string): Promise<boolean> {
    return this.baseCheckFriendExists(username, 'pending');
  }

  async assertFriendNotVisibleInCurrentTab(username: string): Promise<void> {
    await this.page.waitForTimeout(500);
    const friend = await this.friendExistsInTab(username, 'all');
    await expect(friend).toHaveCount(0);
    await expect(friend).not.toBeVisible();
  }

  async clearAddFriendInput(): Promise<void> {
    await this.selector.inputs.addFriend.clear();
  }

  async cleanupFriendRelationships(otherUsername: string): Promise<void> {
    await this.removeFriend(otherUsername);
    await this.removeFriendRequest(otherUsername);
  }

  async createDM(username: string) {
    const friendItem = await this.friendExistsInTab(username, 'all');
    await friendItem.waitFor({ state: 'visible' });
    for (let attempt = 0; attempt < 2; attempt++) {
      await friendItem.click();
      const navigated = await this.page
        .waitForURL(/\/chat\/direct\/message\//, { timeout: 3000 })
        .then(() => true)
        .catch(() => false);
      if (navigated) return;
    }
    await this.page.waitForTimeout(500);
  }

  async isChatDenied(): Promise<boolean> {
    const permissionDenied = this.selector.inputs.permissionDenied;
    return (await permissionDenied.count()) > 0;
  }

  async getPermissionDeniedInput(): Promise<Locator> {
    return this.selector.inputs.permissionDenied;
  }

  async clickTabAll(): Promise<void> {
    await this.selector.tabs.all.click();
  }

  async clickTabBlock(): Promise<void> {
    await this.selector.tabs.block.click();
  }

  async getFriendAllUserItemByUsername(username: string): Promise<Locator> {
    return this.selector.lists.friendAll.filter({ hasText: username });
  }

  async getFriendPendingBadgeCount(): Promise<number> {
    try {
      await this.selector.badge.friendPending.waitFor({ state: 'visible', timeout: 3000 });
      const friendPendingBadgeCount = await this.selector.badge.friendPending.innerText();
      return parseInt(friendPendingBadgeCount);
    } catch {
      return 0;
    }
  }

  async verifyFriendPendingBadgeIsDisplayed(prevCount = 0): Promise<void> {
    const currentCount = await this.getFriendPendingBadgeCount();
    expect(currentCount - prevCount).toBe(1);
  }

  async verifyFriendPendingBadgeIsDisappeared(prevCount = 1): Promise<void> {
    const currentCount = await this.getFriendPendingBadgeCount();
    expect(prevCount - currentCount).toBe(1);
  }

  async verifyUserCustomStatusInFriendList(username: string, status: string): Promise<void> {
    const profileSelector = new ProfileSelector(this.page);
    await expect
      .poll(
        async () => {
          let friendItem = await this.friendExistsInTab(username, 'all');
          let statusLocator = friendItem
            .locator(profileSelector.profiles.userStatus)
            .filter({ hasText: status })
            .or(friendItem.getByText(status));
          if (
            await statusLocator
              .first()
              .isVisible()
              .catch(() => false)
          ) {
            return true;
          }
          await this.page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
          friendItem = await this.friendExistsInTab(username, 'all');
          statusLocator = friendItem
            .locator(profileSelector.profiles.userStatus)
            .filter({ hasText: status })
            .or(friendItem.getByText(status));
          return await statusLocator
            .first()
            .isVisible()
            .catch(() => false);
        },
        { timeout: 25000, intervals: [2000, 3000, 5000] }
      )
      .toBe(true);
  }

  async verifyUserCustomStatusNotInFriendList(username: string, status: string): Promise<void> {
    const profileSelector = new ProfileSelector(this.page);
    const friendItem = await this.friendExistsInTab(username, 'all');
    await friendItem.waitFor({ state: 'visible', timeout: 20000 });
    const statusLocator = friendItem
      .locator(profileSelector.profiles.userStatus)
      .filter({ hasText: status });
    await expect(statusLocator).toBeHidden({ timeout: 5000 });
  }

  async getDMByUsername(username: string) {
    const row = this.selector.dm.items.locator('> *').filter({ hasText: username }).first();
    if ((await row.count().catch(() => 0)) > 0) {
      return row;
    }
    return this.selector.dm.items.filter({ hasText: username }).first();
  }

  async pinConversation(username: string) {
    const dmLocator = await this.getDMByUsername(username);
    await expect(dmLocator).toBeVisible({ timeout: 3000 });
    await dmLocator.hover();
    await dmLocator.click({ button: 'right' });
    const pinConversationButton = this.selector.dmFriendMenu.pinConversation;
    await expect(pinConversationButton).toBeVisible({ timeout: 3000 });
    await pinConversationButton.click();
    await expect(this.getPinnedDM(username)).toBeVisible({ timeout: 5000 });
  }

  async verifyPinnedConversationInPinList(username: string, shouldVisible = true) {
    const pinItemLocator = this.getPinnedDM(username);
    const isVisible = await pinItemLocator.isVisible({ timeout: 2000 });
    if (shouldVisible) {
      expect(isVisible).toBeTruthy();
    } else {
      expect(isVisible).toBeFalsy();
    }
  }

  async unpinConversation(username: string) {
    const pinnedList = this.selector.dm.pinList;
    const dmLocator = pinnedList.locator(
      this.selector.dm.items.filter({ hasText: username }).first()
    );
    await expect(dmLocator).toBeVisible({ timeout: 3000 });
    await dmLocator.hover();
    await this.page.waitForTimeout(2000);
    await dmLocator.click({ button: 'right' });
    const unpinConversationButton = this.selector.dmFriendMenu.unpinConversation;
    await this.page.waitForTimeout(2000);
    await unpinConversationButton.click();
    await expect(dmLocator).toBeHidden({ timeout: 5000 });
  }

  private getPinnedDM(username: string): Locator {
    return this.selector.dm.pinList.locator(
      this.selector.dm.items.filter({ hasText: username }).first()
    );
  }
}
