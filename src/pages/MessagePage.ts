import MessageSelector from '@/data/selectors/MessageSelector';
import { ROUTES } from '@/selectors';
import { DirectMessageHelper } from '@/utils/directMessageHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { getImageHash } from '@/utils/images';
import { FileSizeTestHelpers, UploadType } from '@/utils/uploadFileHelpers';
import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

const CLOSE_DM_BUTTON_SELECTOR = generateE2eSelector(
  'chat.direct_message.chat_item.close_dm_button'
);
const MISSING_AVATAR_SOURCE_ERROR = 'Avatar src is null or undefined';

export class MessagePage extends BasePage {
  private helpers: DirectMessageHelper;
  private selector: MessageSelector;

  firstUserNameText: string = '';
  secondUserNameText: string = '';
  message: string = '';
  messageCreateTopic: string = '';
  messageInTopic: string = '';
  groupNameText: string = '';

  constructor(page: Page) {
    super(page);
    this.helpers = new DirectMessageHelper(page);
    this.selector = new MessageSelector(page);
  }

  async getFirstMessage(): Promise<Locator> {
    return this.selector.messages.first();
  }

  async createDM(): Promise<string> {
    try {
      await this.selector.buttonCreateGroupSidebar.click();

      const userItem = this.selector.userItem.first();

      await userItem.waitFor({
        state: 'visible',
      });

      const firstUser = await this.getFriendName(userItem);

      await userItem.click();

      await this.selector.createGroupButton.click();
      await expect(this.selector.messageInput).toBeVisible({ timeout: 5000 });

      return firstUser;
    } catch (error) {
      console.error('Error creating DM:', error);
      throw error;
    }
  }

  async createDMByName(userName: string): Promise<void> {
    try {
      await this.selector.buttonCreateGroupSidebar.click();
      await expect(this.selector.friendItems.filter({ hasText: userName })).toBeVisible({
        timeout: 5000,
      });
      await this.selector.friendItems.filter({ hasText: userName }).first().hover();
      await this.selector.friendItems.filter({ hasText: userName }).first().click();
      await this.selector.createGroupButton.click();
      await expect(this.selector.messageInput).toBeVisible({ timeout: 5000 });
    } catch (error) {
      console.error('Error creating DM:', error);
      throw error;
    }
  }

  async gotoDMPage(): Promise<void> {
    await this.navigate(ROUTES.DIRECT_FRIENDS);
  }

  async dismissPermissionModalIfPresent(): Promise<void> {
    const modal = this.page
      .locator(
        `${generateE2eSelector('clan_page.settings.modal.permission')}, [data-e2e*="modal.permission"], [data-e2e*="modal-permission"]`
      )
      .first();
    if (await modal.isVisible({ timeout: 1500 }).catch(() => false)) {
      const btn = modal
        .locator(
          `${generateE2eSelector('clan_page.settings.modal.permission.cancel')}, ${generateE2eSelector('clan_page.settings.modal.permission.confirm')}, button:has-text("Cancel"), button`
        )
        .first();
      await btn.click({ force: true }).catch(() => {});
      await modal.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
      await this.page.keyboard.press('Escape').catch(() => {});
    }
  }

  async ensureGroupChat(): Promise<void> {
    await this.dismissPermissionModalIfPresent();
    const existingGroup = this.page
      .locator(generateE2eSelector('chat.direct_message.chat_item.group_name'))
      .or(this.page.locator('[data-e2e*="chat_item.group_name"]'))
      .first();
    try {
      await existingGroup.waitFor({ state: 'visible', timeout: 5000 });
      await existingGroup.click({ force: true });
      if (await this.selector.messageInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        return;
      }
    } catch {
      // If no existing group after 5s, proceed to createGroup
    }
    await this.createGroup();
  }

  async createGroup(friendIndices?: number[]): Promise<void> {
    await this.dismissPermissionModalIfPresent();
    const maxRetries = 6;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      await this.openSelectFriendsModal();
      // Escalate friend count on retries when random pairs hit an existing hidden group (code 6)
      const friendCount = friendIndices ? friendIndices.length : 2 + Math.floor(attempt / 2);
      await this.pickFriends(friendCount, friendIndices);
      await this.submitCreate();

      try {
        await expect(this.selector.createGroupButton).toBeHidden({ timeout: 4000 });
        if (
          !(await this.selector.messageInput
            .first()
            .isVisible({ timeout: 3000 })
            .catch(() => false))
        ) {
          const createdGroup = this.page
            .locator(generateE2eSelector('chat.direct_message.chat_item.group_name'))
            .or(this.selector.groupName)
            .or(
              this.page.locator(
                '[data-e2e*="chat_item-group_name"], [data-e2e*="chat_item-namegroup"]'
              )
            )
            .first();
          if (await createdGroup.isVisible({ timeout: 3000 }).catch(() => false)) {
            await createdGroup.click({ force: true }).catch(() => {});
          }
        }
        await expect(this.selector.messageInput.first()).toBeVisible({ timeout: 6000 });
        return;
      } catch {
        await this.dismissPermissionModalIfPresent();
        const existingGroup = this.page
          .locator(generateE2eSelector('chat.direct_message.chat_item.group_name'))
          .or(this.selector.groupName)
          .or(
            this.page.locator(
              '[data-e2e*="chat_item-group_name"], [data-e2e*="chat_item-namegroup"]'
            )
          )
          .first();
        if (await existingGroup.isVisible().catch(() => false)) {
          await this.page.keyboard.press('Escape').catch(() => {});
          await existingGroup.click({ force: true }).catch(() => {});
          if (
            await this.selector.messageInput
              .first()
              .isVisible({ timeout: 3000 })
              .catch(() => false)
          ) {
            return;
          }
        }
        await this.page.keyboard.press('Escape').catch(() => {});
        await this.page.waitForTimeout(1000);
      }
    }

    const existingGroup = this.page
      .locator(generateE2eSelector('chat.direct_message.chat_item.group_name'))
      .or(this.selector.groupName)
      .or(
        this.page.locator('[data-e2e*="chat_item-group_name"], [data-e2e*="chat_item-namegroup"]')
      )
      .first();
    if (await existingGroup.isVisible().catch(() => false)) {
      await existingGroup.click({ force: true }).catch(() => {});
    }

    await expect(this.selector.createGroupButton)
      .toBeHidden()
      .catch(() => {});
    await expect(this.selector.messageInput.first()).toBeVisible({ timeout: 8000 });
  }

  async clickEditButton(): Promise<void> {
    await expect(this.selector.messageInput).toBeVisible({ timeout: 5000 });
    await this.selector.groupName.click();
    await expect(this.selector.editGroupModal).toBeVisible();
  }

  async openSelectFriendsModal(): Promise<void> {
    await this.dismissPermissionModalIfPresent();
    await this.selector.buttonCreateGroupSidebar.click();
    try {
      await this.selector.friendItems.first().waitFor({ state: 'visible', timeout: 5000 });
    } catch {
      await this.page.keyboard.press('Escape').catch(() => {});
      await this.page.waitForTimeout(1000);
      await this.selector.buttonCreateGroupSidebar.click();
      await this.selector.friendItems
        .first()
        .waitFor({ state: 'visible', timeout: 5000 })
        .catch(() => {});
    }
  }

  private async getFriendName(friend: Locator): Promise<string> {
    const usernameLocator = friend.locator(
      generateE2eSelector('chat.direct_message.friend_list.username_friend_item')
    );
    if ((await usernameLocator.count()) > 0) {
      const displayName = (await usernameLocator.first().innerText()).trim();
      if (displayName) return displayName;
    }
    return (await friend.locator('span:not([data-e2e])').last().innerText()).trim();
  }

  async pickFriends(count: number = 2, friendIndices?: number[]): Promise<void> {
    await expect
      .poll(() => this.selector.friendItems.count(), {
        message: 'Wait until at least 1 friend is available',
        timeout: 10000,
      })
      .toBeGreaterThanOrEqual(1);

    const totalFriends = await this.selector.friendItems.count();
    const actualCount = Math.min(count, totalFriends);
    let indicesToPick = friendIndices;

    if (!indicesToPick || indicesToPick.length < actualCount) {
      const pool = Array.from({ length: totalFriends }, (_, i) => i);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      indicesToPick = pool.slice(0, actualCount);
    }

    for (const idx of indicesToPick) {
      const item = this.selector.friendItems.nth(idx);
      const checkbox = item.locator('input[type="checkbox"]');
      if ((await checkbox.count()) > 0 && !(await checkbox.isChecked().catch(() => false))) {
        await checkbox.check({ force: true }).catch(async () => {
          await item.click({ force: true });
        });
      } else {
        await item.click({ force: true });
      }
    }

    if (indicesToPick[0] !== undefined) {
      const first = this.selector.friendItems.nth(indicesToPick[0]);
      this.firstUserNameText = await this.getFriendName(first).catch(() => '');
    }
    if (indicesToPick[1] !== undefined) {
      const second = this.selector.friendItems.nth(indicesToPick[1]);
      this.secondUserNameText = await this.getFriendName(second).catch(() => '');
    }
  }

  async submitCreate(): Promise<void> {
    const btn = this.selector.createGroupButton
      .or(this.page.locator('button').filter({ hasText: /Create Group/i }))
      .first();
    await btn.click({ force: true });

    const permissionModal = this.page.locator(
      generateE2eSelector('clan_page.settings.modal.permission')
    );
    try {
      await Promise.race([
        btn.waitFor({ state: 'hidden', timeout: 5000 }),
        permissionModal.waitFor({ state: 'visible', timeout: 5000 }),
      ]);
    } catch {
      // Timeout waiting for either
    }

    if (await permissionModal.isVisible().catch(() => false)) {
      const modalBtn = permissionModal.locator('button').first();
      await modalBtn.click({ force: true }).catch(() => {});
      await permissionModal.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
      await this.page.keyboard.press('Escape').catch(() => {});
      await this.page.waitForTimeout(500);
    }
  }

  async isGroupCreated(prevGroupCount: number): Promise<boolean> {
    try {
      await expect
        .poll(
          async () => {
            const count = await this.helpers.countGroups();
            if (count >= prevGroupCount + 1) return true;
            const isVisible = await this.selector.groupName.isVisible().catch(() => false);
            if (isVisible) return true;
            const url = this.page.url();
            if (url.includes('/group/') || url.includes('/chat/direct/')) {
              const hasGroupItem = await this.page
                .locator(generateE2eSelector('chat.direct_message.chat_item.group_name'))
                .first()
                .isVisible()
                .catch(() => false);
              if (hasGroupItem) return true;
            }
            return false;
          },
          { timeout: 8000 }
        )
        .toBe(true);
      return true;
    } catch {
      // Fall back to the rendered group name when the sidebar count updates slowly.
    }

    const isVisible = await this.selector.groupName.isVisible().catch(() => false);
    if (isVisible) return true;

    const groupName = await this.selector.groupName.innerText().catch(() => '');
    if (!groupName) return false;
    const containsFirst = !!this.firstUserNameText && groupName.includes(this.firstUserNameText);
    const containsSecond = !!this.secondUserNameText && groupName.includes(this.secondUserNameText);
    return containsFirst || containsSecond;
  }

  async addMoreMemberToGroup(): Promise<void> {
    await this.dismissPermissionModalIfPresent();
    const groupUrl = this.page.url();

    const addBtn = this.selector.addUserButton
      .or(
        this.page.locator(
          generateE2eSelector('chat.direct_message.header.right_container.add_member')
        )
      )
      .or(this.page.locator(generateE2eSelector('chat.direct_message.button.add_user')));
    await expect(addBtn.first()).toBeVisible({ timeout: 5000 });
    await addBtn.first().click();

    const candidate = this.selector.friendItems.first();
    await expect(candidate).toBeVisible({ timeout: 5000 });
    const memberName = await this.getFriendName(candidate);
    expect(memberName, 'The selected friend must have a display name or username').not.toBe('');

    const checkbox = candidate.locator('input[type="checkbox"]');
    if (await checkbox.count()) {
      await checkbox.check({ force: true }).catch(() => candidate.click({ force: true }));
    } else {
      await candidate.click({ force: true });
    }

    await this.selector.createGroupButton.click();
    await expect(this.selector.createGroupButton).toBeHidden({ timeout: 8000 });
    await expect(this.page).toHaveURL(groupUrl);

    if (await this.selector.memberCount.isVisible().catch(() => false)) {
      await expect(this.selector.memberCount).toBeVisible();
    }
    if ((await this.selector.secondarySideBar.member.item.count()) > 0) {
      await expect(
        this.page
          .locator(generateE2eSelector('clan_page.secondary_side_bar.member'))
          .filter({ has: this.page.getByText(memberName, { exact: true }) })
      ).toHaveCount(1);
    }
  }

  async addMemberToCurrentConversation(): Promise<void> {
    await this.dismissPermissionModalIfPresent();
    await this.selector.addUserButton.click();
    await this.dismissPermissionModalIfPresent();
    await expect(this.selector.friendItems.first()).toBeVisible({ timeout: 5000 });

    const friendCount = await this.selector.friendItems.count();
    let selected = false;
    for (let i = 0; i < friendCount; i++) {
      const candidate = this.selector.friendItems.nth(i);
      if (await candidate.isVisible().catch(() => false)) {
        const checkbox = candidate.locator('input[type="checkbox"]');
        const isDisabled = await checkbox.getAttribute('disabled').catch(() => null);
        if (isDisabled === null) {
          if (await checkbox.count()) {
            await checkbox.check({ force: true }).catch(() => candidate.click({ force: true }));
          } else {
            await candidate.click({ force: true });
          }
          selected = true;
          break;
        }
      }
    }
    if (!selected && friendCount > 0) {
      await this.selector.friendItems.first().click({ force: true });
    }
    await this.dismissPermissionModalIfPresent();
    await this.selector.createGroupButton.click({ force: true });

    const modalHidden = await this.selector.createGroupButton
      .waitFor({ state: 'hidden', timeout: 5000 })
      .then(() => true)
      .catch(() => false);

    if (!modalHidden) {
      await this.page.keyboard.press('Escape');
      await this.selector.createGroupButton
        .waitFor({ state: 'hidden', timeout: 5000 })
        .catch(() => {});
      await this.dismissPermissionModalIfPresent();
      const groupInSidebar = this.page
        .locator(generateE2eSelector('chat.direct_message.chat_item.group_name'))
        .first();
      if (await groupInSidebar.isVisible().catch(() => false)) {
        await groupInSidebar.click({ force: true });
      }
    }
    await this.dismissPermissionModalIfPresent();
  }

  async closeDM(username: string): Promise<void> {
    const user = await this.selector.listDMItems
      .filter({
        has: this.page
          .locator(generateE2eSelector('chat.direct_message.chat_item.username'))
          .filter({ hasText: username }),
      })
      .first();

    await expect(user).toBeVisible({ timeout: 5000 });
    await user.hover();
    const closeBtn = user.locator(CLOSE_DM_BUTTON_SELECTOR);
    await expect(closeBtn).toBeVisible({ timeout: 3000 });
    await closeBtn.click({ force: true });

    const confirmButton = this.page.locator(
      generateE2eSelector('modal.confirm_modal.button.confirm')
    );
    await expect(confirmButton).toBeVisible();
    await confirmButton.click();
    await expect(confirmButton).toBeHidden();
    await expect(user).toBeHidden();
  }

  async isDMClosed(username: string): Promise<boolean> {
    const count = await this.selector.userNamesInDM.count();
    for (let i = 0; i < count; i++) {
      const text = (await this.selector.userNamesInDM.nth(i).innerText()).trim();
      if (text === username) {
        return false;
      }
    }
    return true;
  }

  async leaveGroupByXBtn(): Promise<string> {
    const rawText = await this.selector.group.innerText();
    const groupName = rawText.split('\n')[0].trim();

    await this.selector.group.hover();
    await this.selector.leaveGroupButton.click({ force: true });
    await this.selector.confirmLeaveGroupButton.click();

    return groupName;
  }

  async getFriendItemFromFriendList(friendName: string): Promise<Locator> {
    return this.selector.friendListItems.filter({ hasText: friendName }).first();
  }

  async createDMWithFriendName(friendName: string): Promise<void> {
    const friendItem = this.selector.friendListItems.filter({ hasText: friendName }).first();
    await friendItem.click();
    await expect(this.selector.messageInput).toBeVisible({ timeout: 5000 });
  }

  async openUserProfile(): Promise<void> {
    await this.selector.headerUserProfileButton.click();
    await this.page.waitForTimeout(1000);
  }

  getFriendItemFromListDM(friendName: string): Locator {
    const dmItem = this.selector.listDMItems;
    return dmItem.filter({ hasText: friendName }).first();
  }

  async isLeavedGroup(groupName: string): Promise<boolean> {
    const count = await this.selector.userNamesInDM.count();
    for (let i = 0; i < count; i++) {
      const text = (await this.selector.userNamesInDM.nth(i).innerText()).trim();
      if (text === groupName) {
        return false;
      }
    }
    return true;
  }

  async sendMessage(message: string): Promise<void> {
    this.message = message;
    if (await this.selector.firstUserAddDM.isVisible({ timeout: 1000 }).catch(() => false)) {
      await this.selector.firstUserAddDM.click().catch(() => {});
    }
    await this.selector.messageInput.click();
    await this.selector.messageInput.fill(message);
    await this.selector.messageInput.press('Enter');
    await expect(this.selector.messages.filter({ hasText: message }).last()).toBeVisible({
      timeout: 8000,
    });
  }

  async getMessageWithProfileName(profileName: string): Promise<Locator> {
    return this.selector.messages.filter({ hasText: profileName }).last();
  }

  async sendMessageWhenInDM(message: string): Promise<void> {
    this.message = message;
    await this.selector.messageInput.click();
    await this.selector.messageInput.fill(message);
    await this.selector.messageInput.press('Enter');
    const msgLocator = this.selector.messages
      .filter({ hasText: message })
      .or(
        this.page.locator(
          `[data-e2e*="message"]:has-text("${message}"), p:has-text("${message}"), div:has-text("${message}")`
        )
      )
      .last();
    await expect(msgLocator).toBeVisible({
      timeout: 8000,
    });
  }

  async isMessageSend(): Promise<boolean> {
    const lastMessage = this.selector.messages.last();
    const text = await lastMessage.innerText();

    return text.includes(this.message);
  }

  async updateNameGroupChatDM(groupName: string): Promise<void> {
    await this.dismissPermissionModalIfPresent();
    this.groupNameText = groupName;

    if (await this.selector.group.isVisible({ timeout: 2000 }).catch(() => false)) {
      await this.selector.group.click({ force: true }).catch(() => {});
    }

    const editBtn = this.selector.editGroupButton
      .or(this.page.locator('[title="Click to edit group"], [aria-label="Click to edit group"]'))
      .or(
        this.page.locator('div:has-text("Click to edit group"), p:has-text("Click to edit group")')
      )
      .first();

    await expect(editBtn).toBeVisible({ timeout: 5000 });
    await editBtn.click({ force: true });

    await expect(this.selector.groupNameInput).toBeVisible({ timeout: 5000 });
    await this.selector.groupNameInput.click();
    await this.selector.groupNameInput.fill('');
    await this.selector.groupNameInput.fill(groupName);

    await expect(this.selector.saveGroupNameButton).toBeVisible({ timeout: 5000 });
    await this.selector.saveGroupNameButton.click({ force: true });

    const updatedGroupHeader = this.selector.groupName
      .filter({ hasText: groupName })
      .or(
        this.page
          .locator('[title="Click to edit group"], [aria-label="Click to edit group"]')
          .filter({ hasText: groupName })
      )
      .or(
        this.page.locator(
          `div:has-text("${groupName}"), p:has-text("${groupName}"), span:has-text("${groupName}")`
        )
      )
      .first();
    await expect(updatedGroupHeader).toContainText(groupName, { timeout: 8000 });
  }

  async isGroupNameDMUpdated(): Promise<boolean> {
    const updatedGroupHeader = this.selector.groupName
      .or(this.page.locator('[title="Click to edit group"], [aria-label="Click to edit group"]'))
      .or(
        this.page.locator(
          `div:has-text("${this.groupNameText}"), p:has-text("${this.groupNameText}"), span:has-text("${this.groupNameText}")`
        )
      )
      .first();
    const groupName = (await updatedGroupHeader.innerText().catch(() => '')).trim();
    return groupName.includes(this.groupNameText);
  }

  async openMessageActions(messageItem: Locator): Promise<void> {
    await messageItem.scrollIntoViewIfNeeded().catch(() => {});
    await messageItem.hover();

    const optionButton = messageItem.locator(
      `${generateE2eSelector('chat.hover_message_actions.button.base')}[title="Option"]`
    );
    const optionVisible = await optionButton
      .waitFor({ state: 'visible', timeout: 3000 })
      .then(() => true)
      .catch(() => false);
    if (optionVisible) {
      await optionButton.click();
      return;
    }

    await messageItem.click({ button: 'right', force: true });
  }

  async pinLastMessage() {
    const lastMessage = this.selector.messages.last();
    await expect(lastMessage).toBeVisible({ timeout: 10000 });
    await lastMessage.scrollIntoViewIfNeeded().catch(() => {});
    await lastMessage.click({ button: 'right' });
    if (!(await this.selector.pinMessageButton.isVisible({ timeout: 3000 }).catch(() => false))) {
      await this.page.keyboard.press('Escape').catch(() => {});
      await lastMessage.click({ button: 'right', force: true });
    }
    await expect(this.selector.pinMessageButton).toBeVisible({ timeout: 5000 });
    await this.selector.pinMessageButton.click();
    await this.selector.confirmPinMessageButton.click();
  }

  async pinSpecificMessage(messageItem: Locator) {
    await expect(messageItem).toBeVisible({ timeout: 10000 });
    await messageItem.scrollIntoViewIfNeeded().catch(() => {});
    await messageItem.click({ button: 'right' });
    const isPinVisible = await this.selector.pinMessageButton
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    if (!isPinVisible) {
      await this.page.keyboard.press('Escape').catch(() => {});
      await messageItem.click({ button: 'right', force: true });
    }
    await expect(this.selector.pinMessageButton).toBeVisible({ timeout: 5000 });
    await this.selector.pinMessageButton.click();
    await this.selector.confirmPinMessageButton.click();
  }

  async verifyLatestTopicInHeader(
    expectedContent?: string,
    supersededContent?: string
  ): Promise<void> {
    const topicItem = this.selector.topicPinBanner.topicItem;
    await expect(topicItem).toBeVisible({ timeout: 15000 });
    if (expectedContent) {
      await expect(topicItem).toContainText(expectedContent, { timeout: 10000 });
    }
    if (supersededContent) {
      await expect(topicItem).not.toContainText(supersededContent);
    }
  }

  async verifyLatestPinnedMessageInHeader(
    expectedContent?: string,
    supersededContent?: string
  ): Promise<void> {
    const pinItem = this.selector.topicPinBanner.pinItem;
    await expect(pinItem).toBeVisible({ timeout: 15000 });
    if (expectedContent) {
      await expect(pinItem).toContainText(expectedContent, { timeout: 10000 });
    }
    if (supersededContent) {
      await expect(pinItem).not.toContainText(supersededContent);
    }
  }

  async verifyLatestPinnedAttachmentInHeader(fileName: string): Promise<void> {
    const pinItem = this.selector.topicPinBanner.pinItem;
    await expect(pinItem).toBeVisible({ timeout: 15000 });
    const attachment = pinItem
      .getByText(fileName, { exact: true })
      .or(pinItem.locator(`img[alt="${fileName}"]`));
    await expect(attachment.first()).toBeVisible({ timeout: 15000 });
  }

  async openLatestTopicFromHeader(): Promise<void> {
    await this.selector.topicPinBanner.topicItem.click();
    await expect(this.selector.topicBox).toBeVisible({ timeout: 10000 });
  }

  async openLatestPinnedMessageFromHeader(): Promise<void> {
    await this.selector.topicPinBanner.pinItem.click();
  }

  async dismissTopicPinBanner(): Promise<void> {
    await expect(this.selector.topicPinBanner.container).toBeVisible({ timeout: 10000 });
    await this.selector.topicPinBanner.dismissButton.click();
    await expect(this.selector.topicPinBanner.confirmDismissButton).toBeVisible({ timeout: 5000 });
    await this.selector.topicPinBanner.confirmDismissButton.click();
    await expect(this.selector.topicPinBanner.container).toBeHidden({ timeout: 10000 });
  }

  async verifyTopicPinBannerHidden(): Promise<void> {
    await expect(this.selector.topicPinBanner.container).toBeHidden({ timeout: 10000 });
  }

  async getLastMessageWithProfileName(profileName: string): Promise<Locator> {
    return this.selector.messages.filter({ hasText: profileName }).last();
  }

  async deleteLastMessage() {
    const lastMessage = this.selector.messages.last();
    await expect(lastMessage).toBeVisible({ timeout: 5000 });
    await lastMessage.scrollIntoViewIfNeeded().catch(() => {});
    await lastMessage.click({ button: 'right' });
    if (
      !(await this.selector.deleteMessageButton.isVisible({ timeout: 3000 }).catch(() => false))
    ) {
      await this.page.keyboard.press('Escape').catch(() => {});
      await lastMessage.click({ button: 'right', force: true });
    }
    await expect(this.selector.deleteMessageButton).toBeVisible({ timeout: 5000 });
    await this.selector.deleteMessageButton.scrollIntoViewIfNeeded().catch(() => {});
    await this.selector.deleteMessageButton.click({ force: true }).catch(async () => {
      await this.selector.deleteMessageButton.evaluate(el => (el as HTMLElement).click());
    });
    await expect(this.selector.confirmDeleteMessageButton).toBeVisible({ timeout: 3000 });
    await this.selector.confirmDeleteMessageButton.click();
  }

  async isMessageStillPinned(messageIdentity: string): Promise<boolean> {
    await this.selector.displayListPinButton.click();
    const pinnedMessage = this.selector.pinnedMessages.filter({ hasText: messageIdentity });
    return (await pinnedMessage.count()) > 0;
  }

  async editMessage(messageItem: Locator, newText: string) {
    await messageItem.click({ button: 'right' });
    await this.selector.editMessageButton.click();
    const textarea = this.page.locator('div[class*="mention-input-editor"]').first();
    await textarea.fill(newText);
    await textarea.press('Enter');
    const editedMessage = this.selector.messages.filter({ hasText: newText });
    await expect(editedMessage.last()).toBeVisible({ timeout: 5000 });
    return editedMessage;
  }

  async forwardMessage(messageItem: Locator) {
    await messageItem.click({ button: 'right' });
    await this.selector.forwardMessageButton.first().click();
  }

  private async assertVisibleLocators(locator: Locator | Locator[]): Promise<void> {
    const locators = Array.isArray(locator) ? locator : [locator];
    const [head, ...tail] = locators;
    if (!head) return;
    await expect(head).toBeVisible();
    await expect(head).toHaveCount(1);
    return this.assertVisibleLocators(tail);
  }

  async assertDMHeaderCallVisible(): Promise<void> {
    await this.assertVisibleLocators(this.selector.dmHeaderCallAction);
  }

  async assertDMHeaderVideoCallVisible(): Promise<void> {
    await this.assertVisibleLocators(this.selector.dmHeaderVideoCallAction);
  }

  async assertDMHeaderAddMemberVisible(): Promise<void> {
    await this.assertVisibleLocators(this.selector.dmHeaderAddMemberAction);
  }

  private async assertNotVisibleLocators(locator: Locator | Locator[]): Promise<void> {
    const locators = Array.isArray(locator) ? locator : [locator];
    const [head, ...tail] = locators;
    if (!head) return;
    await expect(head).not.toBeVisible();
    await expect(head).toHaveCount(0);
    return this.assertNotVisibleLocators(tail);
  }

  async assertDMHeaderCallNotVisible(): Promise<void> {
    await this.assertNotVisibleLocators(this.selector.dmHeaderCallAction);
  }

  async assertDMHeaderVideoCallNotVisible(): Promise<void> {
    await this.assertNotVisibleLocators(this.selector.dmHeaderVideoCallAction);
  }

  async assertDMHeaderAddMemberNotVisible(): Promise<void> {
    await this.assertNotVisibleLocators(this.selector.dmHeaderAddMemberAction);
  }

  async openGroupFromName(name: string) {
    const messagePage = new MessagePage(this.page);
    const groupLocator = messagePage.selector.groupNamesInDM
      .or(messagePage.selector.groupName)
      .filter({ hasText: name.slice(0, 20) })
      .first();
    if (!(await groupLocator.isVisible({ timeout: 5000 }).catch(() => false))) {
      await this.page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    }
    await expect(groupLocator).toBeVisible({ timeout: 10000 });
    await groupLocator.scrollIntoViewIfNeeded().catch(() => {});
    await groupLocator.click();
  }

  async updateAvatarForGroup(groupName: string): Promise<void> {
    const fileSizeHelpers = new FileSizeTestHelpers(this.page);

    await expect(this.selector.editGroupButton).toBeVisible({ timeout: 10000 });
    await this.selector.editGroupButton.click({ force: true });
    const groupAvt = await fileSizeHelpers.createFileWithSize(
      'direct_message_icon',
      100 * 1024,
      'jpg'
    );

    const result = await fileSizeHelpers.uploadByTypeAndVerify(
      groupAvt,
      UploadType.GROUP_AVATAR,
      true
    );
    expect(result.success).toBe(true);
    await this.selector.groupNameInput.click();
    await this.selector.groupNameInput.fill('');
    await this.selector.groupNameInput.fill(groupName);
    await expect(this.selector.saveGroupNameButton).toBeVisible({ timeout: 3000 });
    await this.selector.saveGroupNameButton.click();
    try {
      await expect(this.selector.editGroupModal).toBeHidden({ timeout: 10000 });
    } catch {
      if (await this.selector.saveGroupNameButton.isVisible().catch(() => false)) {
        await this.selector.saveGroupNameButton.click({ force: true }).catch(() => {});
      }
      const closeBtn = this.selector.editGroupModal.locator('button:has(svg)').first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click().catch(() => {});
      }
      await this.page.keyboard.press('Escape').catch(() => {});
      await expect(this.selector.editGroupModal).toBeHidden({ timeout: 5000 });
    }
  }

  async getAvatarHashOnDMList(groupName: string): Promise<string> {
    const avatarLocator = this.selector.listDMItems
      .filter({
        hasText: groupName.slice(0, 15),
      })
      .locator(generateE2eSelector('avatar.image'))
      .first();

    await expect
      .poll(
        async () => {
          return await avatarLocator.getAttribute('src');
        },
        { timeout: 8000 }
      )
      .toMatch(/^(https?:\/\/|\/|data:|blob:)/);

    const avatarSrc = await avatarLocator.getAttribute('src');

    if (!avatarSrc) {
      throw new Error(MISSING_AVATAR_SOURCE_ERROR);
    }
    return (await getImageHash(avatarSrc)) ?? '';
  }

  async getAvatarHashOnHeaderChat(): Promise<string> {
    const avatarLocator = this.selector.headerDMAvatar;
    await expect
      .poll(
        async () => {
          return await avatarLocator.getAttribute('src');
        },
        { timeout: 8000 }
      )
      .toMatch(/^(https?:\/\/|\/|data:|blob:)/);
    const avatarSrc = await avatarLocator.getAttribute('src');

    if (!avatarSrc) {
      throw new Error(MISSING_AVATAR_SOURCE_ERROR);
    }
    return (await getImageHash(avatarSrc)) ?? '';
  }

  async openForwardMessageModal(): Promise<void> {
    const lastMsg = this.selector.messages.last();
    await expect(lastMsg).toBeVisible({ timeout: 10000 });
    await lastMsg.scrollIntoViewIfNeeded().catch(() => {});
    await lastMsg.hover();
    await lastMsg.click({ button: 'right' });
    const forwardBtn = this.selector.forwardMessageButton.first();
    if (!(await forwardBtn.isVisible({ timeout: 2500 }).catch(() => false))) {
      await this.page.keyboard.press('Escape').catch(() => {});
      await lastMsg.click({ button: 'right', force: true });
    }
    await expect(forwardBtn).toBeVisible({ timeout: 5000 });
    await forwardBtn.click({ force: true }).catch(async () => {
      await this.page.keyboard.press('Escape').catch(() => {});
      await lastMsg.click({ button: 'right', force: true });
      await expect(forwardBtn).toBeVisible({ timeout: 5000 });
      await forwardBtn.click({ force: true });
    });
    await expect(this.selector.modalForwardMessage).toBeVisible({ timeout: 5000 });
  }

  async getAvatarHashOnForwardPopup(groupName: string): Promise<string> {
    await expect(this.selector.searchUserOnForwardMessageModal).toBeVisible({ timeout: 5000 });
    await this.selector.searchUserOnForwardMessageModal.fill(groupName);
    const groupItemLocator = this.selector.modalForwardMessage.locator(
      generateE2eSelector('suggest_item'),
      {
        hasText: groupName,
      }
    );
    await expect(groupItemLocator).toBeVisible({ timeout: 5000 });

    const avatarLocator = groupItemLocator.locator('img').first();
    await expect
      .poll(async () => await avatarLocator.getAttribute('src'), {
        timeout: 8000,
      })
      .toMatch(/^(https?:\/\/|\/|data:|blob:)/);

    const avatarSrc = await avatarLocator.getAttribute('src');

    if (!avatarSrc) {
      throw new Error(MISSING_AVATAR_SOURCE_ERROR);
    }

    return (await getImageHash(avatarSrc)) ?? '';
  }

  async openSearchModalbyPressCtrlK(): Promise<void> {
    await this.page.waitForTimeout(500);
    await this.page.keyboard.press('Control+k');
    if (!(await this.selector.searchModal.isVisible({ timeout: 2500 }).catch(() => false))) {
      await this.page
        .locator('body')
        .click({ position: { x: 10, y: 10 } })
        .catch(() => {});
      await this.page.keyboard.press('Control+k');
    }
    await expect(this.selector.searchModal).toBeVisible({
      timeout: 5000,
    });
  }

  async shareScreenIconInDM(): Promise<boolean> {
    const invoiceStatusInFriendList = this.selector.invoiceStatusFriendList;
    const friendListStatusVisible = await invoiceStatusInFriendList
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    if (friendListStatusVisible) {
      await expect(invoiceStatusInFriendList).toBeVisible();
    }

    return friendListStatusVisible;
  }

  async closeSearchModal(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.selector.searchModal).toBeHidden({
      timeout: 5000,
    });
  }

  async verifyBadgeOnSearchModal(username: string, shouldHaveBadge = true): Promise<void> {
    await this.openSearchModalbyPressCtrlK();
    await expect(this.selector.searchInput).toBeVisible({ timeout: 5000 });
    await this.selector.searchInput.fill(username);
    await this.page.waitForTimeout(3000);
    const suggestItem = this.selector.searchModal.locator(generateE2eSelector('suggest_item'), {
      hasText: username,
    });
    await expect(suggestItem.first()).toBeVisible({ timeout: 5000 });
    const badge = suggestItem.first().locator(generateE2eSelector('suggest_item.count_badge'));
    if (shouldHaveBadge) {
      await expect(badge).toBeVisible({ timeout: 5000 });
    } else {
      await expect(badge).toBeHidden({ timeout: 3000 });
    }
    await this.closeSearchModal();
  }

  async openSearchModalbyClickSearchButton(): Promise<void> {
    await this.selector.searchTriggerButton.click();
    await expect(this.selector.searchModal).toBeVisible({
      timeout: 5000,
    });
  }

  async verifyChannelSearchFromUserSuggestions(expectedUsers: string[]): Promise<void> {
    await this.verifyChannelSearchSuggestions('>', 'From user', [...expectedUsers, '@here']);
    await this.verifyEveryoneSearchSuggestionHidden();
  }

  async verifyChannelSearchMentionSuggestions(expectedUsers: string[]): Promise<void> {
    await this.verifyChannelSearchSuggestions('~', 'Mentions', [...expectedUsers, '@here']);
    await this.verifyEveryoneSearchSuggestionHidden();
  }

  private async verifyEveryoneSearchSuggestionHidden(): Promise<void> {
    // UserMentionList deliberately excludes the everyone role from suggestions.
    await expect(
      this.selector.searchMessage.select.item.filter({ hasText: /^Everyone$/ })
    ).toHaveCount(0);
  }

  async verifyChannelSearchHasSuggestions(): Promise<void> {
    await this.verifyChannelSearchSuggestions('&', 'Has', ['video', 'link', 'image']);
  }

  private async verifyChannelSearchSuggestions(
    trigger: '>' | '~' | '&',
    heading: 'From user' | 'Mentions' | 'Has',
    expectedItems: string[]
  ): Promise<void> {
    await expect(this.selector.searchMessage.input.select).toBeVisible({ timeout: 5000 });
    await this.selector.searchMessage.input.select.click();
    await this.selector.searchMessage.input.select.fill('');
    await this.selector.searchMessage.input.select.pressSequentially(trigger);

    await expect(this.page.getByRole('heading', { name: heading })).toBeVisible({
      timeout: 5000,
    });
    await expect(this.page.getByText('Search for:', { exact: true })).toBeVisible({
      timeout: 5000,
    });

    const suggestionItems = this.selector.searchMessage.select.item;
    for (const item of expectedItems) {
      await expect(suggestionItems.filter({ hasText: item })).toBeVisible({ timeout: 5000 });
    }
  }

  async sendMessageInCurrentChannel(message: string): Promise<void> {
    await this.selector.messageInput.fill(message);
    await this.selector.messageInput.press('Enter');
    await expect(this.selector.messages.filter({ hasText: message }).last()).toBeVisible({
      timeout: 5000,
    });
  }

  async getAvatarHashOnSearchModal(groupName: string): Promise<string> {
    await expect(this.selector.searchInput).toBeVisible({ timeout: 5000 });
    await this.selector.searchInput.fill(groupName);
    await this.page.waitForTimeout(3000);
    const groupItemLocator = this.selector.searchModal.locator(
      generateE2eSelector('suggest_item'),
      {
        hasText: groupName,
      }
    );
    await expect(groupItemLocator).toBeVisible({ timeout: 5000 });
    const avatarLocator = groupItemLocator.locator('img').first();
    await expect
      .poll(async () => await avatarLocator.getAttribute('src'), {
        timeout: 8000,
      })
      .toMatch(/^(https?:\/\/|\/|data:|blob:)/);
    const avatarSrc = await avatarLocator.getAttribute('src');

    if (!avatarSrc) {
      throw new Error(MISSING_AVATAR_SOURCE_ERROR);
    }
    return (await getImageHash(avatarSrc)) ?? '';
  }

  async leaveAllGroup() {
    const chatList = this.selector.listDMItems;

    try {
      await chatList.first().waitFor({ state: 'visible', timeout: 5000 });
    } catch {
      console.log('Account clean, no group/chat to leave.');
      return;
    }

    let consecutiveFailures = 0;
    while (consecutiveFailures < 3) {
      const group = chatList
        .filter({
          has: this.page.locator(generateE2eSelector('chat.direct_message.chat_item.group_name')),
        })
        .first();

      const groupCount = await group.count();
      if (groupCount === 0) {
        console.log('✅ No more groups to leave.');
        break;
      }

      try {
        await group.hover({ timeout: 5000 });
        const leaveGroupButton = group.locator(CLOSE_DM_BUTTON_SELECTOR);
        await leaveGroupButton.first().click({ force: true });

        const confirmLeaveGroupButton = this.page
          .locator(generateE2eSelector('chat.direct_message.leave_group.button'))
          .or(
            this.page
              .locator('.fixed.inset-0.z-50 div, .fixed.inset-0.z-50 button')
              .filter({ hasText: /^Leave Group$/i })
          )
          .first();

        if (await confirmLeaveGroupButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          await confirmLeaveGroupButton.click({ force: true });
          await expect(confirmLeaveGroupButton)
            .toBeHidden({ timeout: 10000 })
            .catch(async () => {
              await this.page.keyboard.press('Escape');
            });
          consecutiveFailures = 0;
        } else {
          consecutiveFailures++;
        }
      } catch {
        consecutiveFailures++;
        const cancelBtn = this.page
          .locator('.fixed.inset-0.z-50 div, .fixed.inset-0.z-50 button')
          .filter({ hasText: /^Cancel$/i })
          .first();
        if (await cancelBtn.isVisible({ timeout: 500 }).catch(() => false)) {
          await cancelBtn.click({ force: true }).catch(() => {});
        }
      }
    }
  }

  async leaveGroupByName(groupName: string) {
    const group = this.page
      .locator(generateE2eSelector('chat.direct_message.chat_list'))
      .filter({
        has: this.page.locator(generateE2eSelector('chat.direct_message.chat_item.group_name'), {
          hasText: groupName,
        }),
      })
      .first();
    await expect(group).toBeVisible({ timeout: 10000 });
    await group.hover();
    const leaveGroupButton = group.locator(CLOSE_DM_BUTTON_SELECTOR);

    await leaveGroupButton.click({ force: true });
    const confirmLeaveGroupButton = this.page
      .locator(generateE2eSelector('chat.direct_message.leave_group.button'))
      .or(this.page.locator('button:has-text("Leave Group"), button:has-text("Leave")'))
      .first();
    await expect(confirmLeaveGroupButton).toBeVisible({ timeout: 5000 });
    await confirmLeaveGroupButton.click();

    await expect(confirmLeaveGroupButton).toBeHidden({ timeout: 5000 });
  }

  async isChannelPresentOnForwardModal(channelName: string) {
    await expect(this.selector.searchUserOnForwardMessageModal).toBeVisible({ timeout: 5000 });
    await this.selector.searchUserOnForwardMessageModal.fill(channelName);
    const channelItemLocator = this.selector.modalForwardMessage.locator(
      generateE2eSelector('suggest_item'),
      {
        hasText: channelName,
      }
    );

    try {
      await channelItemLocator.waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  async forwardMessageToChannel(channelName: string) {
    await expect(this.selector.searchUserOnForwardMessageModal).toBeVisible({ timeout: 5000 });
    await this.selector.searchUserOnForwardMessageModal.fill(channelName);
    const channelItemLocator = this.selector.modalForwardMessage.locator(
      generateE2eSelector('suggest_item'),
      {
        hasText: channelName,
      }
    );
    await channelItemLocator.waitFor({ state: 'visible', timeout: 5000 });
    await channelItemLocator.first().click();
    await this.selector.sendForwardMessageButton.click();
  }

  async isChannelPresentOnSearchModal(channelName: string) {
    await expect(this.selector.searchInput).toBeVisible({ timeout: 5000 });
    await this.selector.searchInput.fill(channelName);
    const channelItemLocator = this.selector.searchModal.locator(
      generateE2eSelector('suggest_item'),
      {
        hasText: channelName,
      }
    );

    try {
      await channelItemLocator.waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  async closeModalForwardMessage() {
    await this.selector.cancelForwardMessageButton.click();
    await expect(this.selector.searchUserOnForwardMessageModal).toBeHidden({ timeout: 5000 });
  }

  getMessageBuzzHeader() {
    return this.selector.messageBuzzHeader;
  }

  getMessageInput(): Locator {
    return this.selector.messageInput;
  }

  async focusMessageInput(): Promise<void> {
    await this.selector.messageInput.click().catch(() => {});
  }

  async clickMessageBuzzCloseButton() {
    await this.selector.messageBuzzButtonClose.click();
  }

  async fillMessageBuzzInputMessage(message: string) {
    await this.selector.messageBuzzInputMessage.fill(message);
  }

  async clickMessageBuzzSendButton() {
    await this.selector.messageBuzzButtonSend.click();
  }

  async getListDMItems() {
    return this.selector.listDMItems;
  }

  async getChatListContainer() {
    return this.selector.chatListContainer.last();
  }

  async getWelcomeDM() {
    return this.selector.welcomeDM;
  }

  async getDirectMessageBlockButton() {
    return this.selector.directMessageBlockButton;
  }

  async getDirectMessageUnblockButton() {
    return this.selector.directMessageUnblockButton;
  }

  async getMessageByText(text: string): Promise<Locator> {
    return this.selector.messages.filter({ hasText: text }).first();
  }

  async removeFriendFromShortProfile() {
    const unfriendIconButton = this.page.locator(
      generateE2eSelector('short_profile.action.button.remove_friend')
    );
    await expect(unfriendIconButton).toBeVisible({ timeout: 3000 });
    await unfriendIconButton.click();
    const unfriendButton = this.page
      .locator(generateE2eSelector('clan_page.channel_list.panel.item'))
      .filter({ hasText: 'Remove Friend' })
      .first();
    await expect(unfriendButton).toBeVisible({ timeout: 3000 });
    await unfriendButton.click();
  }

  async getLastViewTopicButton() {
    return this.selector.viewTopicButton.last();
  }

  async getTopicInput() {
    return this.selector.topicInput;
  }

  async getGroupName() {
    return this.selector.groupName;
  }
  async getUserLocator(username: string) {
    return this.selector.userNamesInDM.filter({ hasText: username }).first();
  }

  async getUserNamesInDMByGroupName(groupName: string) {
    return this.selector.userNamesInDM.filter({ hasText: groupName });
  }

  async getLastMessage() {
    return this.selector.messages.last();
  }

  async getFirstUserNameAddDM() {
    return this.selector.firstUserNameAddDM;
  }

  async getFooterAvatar() {
    return this.selector.footerAvatar;
  }

  async getHeaderDMAvatar() {
    return this.selector.headerDMAvatar;
  }

  async removeUserFromGroup(username: string) {
    await this.page.keyboard.press('Escape').catch(() => {});
    if (
      !(await this.selector.secondarySideBar.member.item
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      const showMemberButton = this.selector.sumMember.first();
      if (await showMemberButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await showMemberButton.click();
        await this.selector.secondarySideBar.member.item
          .first()
          .waitFor({ state: 'visible', timeout: 5000 })
          .catch(() => {});
      }
    }

    const userLocator = this.selector.secondarySideBar.member.item
      .filter({ hasText: username })
      .first();

    await expect(userLocator).toBeVisible({ timeout: 5000 });
    await userLocator.click({ button: 'right' });

    const popup = this.page
      .locator('div.contexify.z-50.rounded-lg.border-theme-primary')
      .or(this.page.locator('.contexify'))
      .first();
    await expect(popup).toBeVisible({ timeout: 5000 });

    const removeUserButton = popup
      .locator(generateE2eSelector('chat.direct_message.menu.leave_group.button'))
      .or(popup.getByText(/remove.*from.*group/i))
      .or(popup.getByText(/remove.*member/i))
      .or(popup.getByText(/kick.*group/i))
      .or(popup.getByText(/^kick/i));

    await expect(removeUserButton.first()).toBeVisible({ timeout: 3000 });
    await removeUserButton
      .first()
      .scrollIntoViewIfNeeded()
      .catch(() => {});
    await removeUserButton
      .first()
      .click({ force: true })
      .catch(async () => {
        await removeUserButton.first().evaluate(el => (el as HTMLElement).click());
      });

    const confirmBtn = this.page
      .locator(generateE2eSelector('modal.confirm_modal.button.confirm'))
      .or(
        this.page.locator(
          'button.bg-red-500, button.bg-theme-negative, button:has-text("Remove"), button:has-text("Confirm")'
        )
      );
    if (
      await confirmBtn
        .first()
        .isVisible({ timeout: 2000 })
        .catch(() => false)
    ) {
      await confirmBtn.first().click();
    }

    await expect(userLocator).toBeHidden({ timeout: 8000 });
  }

  async waitForMessageInput(): Promise<void> {
    await expect(this.selector.messageInput).toBeVisible({ timeout: 10000 });
  }

  async pickFriendByName(username: string) {
    return this.selector.friendItems.filter({ hasText: username }).first().click();
  }

  async pickAnotherFriendExcluding(excludedUsername: string): Promise<string> {
    const otherFriends = this.selector.friendItems.filter({ hasNotText: excludedUsername });
    const count = await otherFriends.count();
    if (count > 0) {
      const randomIdx = Math.floor(Math.random() * count);
      const candidate = otherFriends.nth(randomIdx);
      const text = await candidate.innerText().catch(() => '');
      await candidate.click();
      return text.split('\n')[0].trim();
    }
    return '';
  }

  async createGroupWithUser(targetUsername: string): Promise<string> {
    const maxRetries = 5;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      await this.openSelectFriendsModal();
      await this.pickFriendByName(targetUsername);
      const third = await this.pickAnotherFriendExcluding(targetUsername);
      await this.submitCreate();

      try {
        const createBtn = this.selector.createGroupButton.or(
          this.page.locator('button').filter({ hasText: /Create Group/i })
        );
        await expect(createBtn.first()).toBeHidden({ timeout: 5000 });
        await expect(this.selector.messageInput).toBeVisible({ timeout: 8000 });
        return third;
      } catch {
        await this.dismissPermissionModalIfPresent();
        await this.page.keyboard.press('Escape').catch(() => {});
        await this.page.waitForTimeout(1000);
      }
    }
    await expect(this.selector.messageInput).toBeVisible({ timeout: 5000 });
    return '';
  }

  async addUserToGroup(username: string) {
    await expect(this.selector.addUserButton).toBeVisible({ timeout: 5000 });
    await this.selector.addUserButton.click();
    const userToSelect = this.selector.friendItems.filter({ hasText: username }).first();
    await expect(userToSelect).toBeVisible({ timeout: 5000 });
    await userToSelect.click();
    const submitBtn = this.selector.createGroupButton
      .or(this.page.locator('button').filter({ hasText: /Add to Group Chat/i }))
      .or(this.page.locator(generateE2eSelector('chat.direct_message.add_to_group.button')));
    await expect(submitBtn.first()).toBeVisible({ timeout: 5000 });
    await submitBtn.first().click();
  }

  async showMemberGroup() {
    if (
      !(await this.selector.secondarySideBar.member.item
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      const showMemberButton = this.selector.sumMember.first();
      if (await showMemberButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await showMemberButton.click();
      }
    }
  }

  async verifyUserInMemberGroup(username: string) {
    await expect(
      this.selector.secondarySideBar.member.item.filter({ hasText: username })
    ).toBeVisible({ timeout: 3000 });
  }
  async getLastUserSendMessage() {
    return this.selector.displayNameOnMessageChannel.last();
  }

  async getShortProfileDisplayName() {
    return this.selector.profiles.displayName.innerText();
  }

  async getShortProfileInputSendMessage() {
    return this.selector.profiles.input.sendMessage.getAttribute('placeholder');
  }

  async verifyShortProfileUsernameWithInputChat() {
    const displayName = await this.getShortProfileDisplayName();
    const inputChat = await this.getShortProfileInputSendMessage();
    expect(inputChat).toContain(displayName);
  }

  async mentionByText(text: string) {
    await this.selector.messageInput.fill(`@${text}`);
    await this.page.waitForTimeout(1000);
    await this.selector.messageInput.press('Enter');
    await this.page.waitForTimeout(1000);
    await this.selector.messageInput.press('Enter');
    await this.page.waitForTimeout(2000);
  }

  async verifyShortProfileIsUnknownUser() {
    await expect(this.selector.profiles.displayName).toBeHidden({ timeout: 2000 });
    await expect(this.selector.profiles.username).toBeHidden({ timeout: 2000 });
    await expect(
      this.selector.anonymous.anonymousAvatar
        .or(this.page.getByText(/No user information available/i))
        .first()
    ).toBeVisible({ timeout: 2000 });
  }

  async openAnonymous() {
    await this.page.keyboard.press('ControlOrMeta+Shift+Enter');
    await expect(this.selector.anonymous.anonymousIcon).toBeVisible({ timeout: 5000 });
  }

  async closeAnonymous(): Promise<void> {
    await expect(this.selector.anonymous.anonymousIcon).toBeVisible();
    await this.page.keyboard.press('ControlOrMeta+Shift+Enter');
    await expect(this.selector.anonymous.anonymousIcon).toBeHidden();
  }

  async verifyAnonymousIsVisible() {
    await this.selector.anonymous.anonymousIcon.waitFor({ state: 'visible', timeout: 5000 });
  }

  async sendMessageWithAnonymous(message: string): Promise<void> {
    try {
      await this.selector.messageInput.click();
      await this.selector.messageInput.fill(message);
      await this.selector.messageInput.press('Enter');
      await this.page.waitForTimeout(2000);
      await expect(this.selector.messages.filter({ hasText: message }).last()).toBeVisible({
        timeout: 5000,
      });

      this.message = message;
    } catch (error) {
      console.error('Error sending anonymous message:', error);
      throw error;
    }
  }

  async isAnonymousIconVisible(): Promise<boolean> {
    try {
      await this.selector.anonymous.anonymousIcon.waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  async isAnonymousMessageSent(): Promise<boolean> {
    try {
      const messageItem = this.selector.messages.filter({ hasText: this.message }).last();
      await expect(messageItem).toBeVisible({ timeout: 10000 });
      // Anonymous senders can have a generated name and avatar. The hat marks anonymity.
      const hatIcon = messageItem
        .locator('svg:has(.icon-HatIcon-fill-1), svg[data-icon="hat"], [data-e2e*="anonymous"]')
        .or(messageItem.locator(generateE2eSelector('base_profile.display_name')).locator('svg'))
        .first();
      await expect(hatIcon).toBeVisible({ timeout: 5000 });

      return true;
    } catch (error) {
      console.error('Error verifying anonymous message:', error);
      return false;
    }
  }

  async unpinLastMessage() {
    const lastMessage = this.selector.messages.last();
    await expect(lastMessage).toBeVisible({ timeout: 5000 });
    await lastMessage.click({ button: 'right' });
    await expect(this.selector.unpinMessageButton).toBeVisible({ timeout: 3000 });
    await this.selector.unpinMessageButton.click();
    await expect(this.selector.unpinMessageButton).toBeHidden({ timeout: 3000 });
  }

  async unpinMessageFromPinnedList(message: string): Promise<void> {
    await this.selector.displayListPinButton.click();

    const pinnedMessage = this.selector.pinnedMessages.filter({ hasText: message }).first();
    await expect(pinnedMessage).toBeVisible({ timeout: 5000 });
    await pinnedMessage.hover();

    const scopedRemoveBtn = pinnedMessage
      .locator('[data-e2e="common-pin_message-button-remove_pin"]')
      .first();
    const removeBtn = (await scopedRemoveBtn.isVisible({ timeout: 1500 }).catch(() => false))
      ? scopedRemoveBtn
      : this.selector.removePinnedMessageButtonFromPinnedList.first();

    await expect(removeBtn).toBeVisible({
      timeout: 5000,
    });
    await removeBtn.click();

    await expect(this.selector.unpinMessage.button.unpin).toBeVisible({ timeout: 5000 });
    await this.selector.unpinMessage.button.unpin.click();
    await expect(this.selector.unpinMessage.button.unpin).toBeHidden({ timeout: 5000 });
  }

  async verifyMessageIsUnpinned(message: string): Promise<boolean> {
    await this.selector.displayListPinButton.click();
    const pinnedMessage = this.selector.pinnedMessages.filter({ hasText: message });
    return (await pinnedMessage.count()) === 0;
  }

  async markMessageAsUnread(username: string) {
    const lastMessage = this.selector.messages.filter({ hasText: username }).last();
    await expect(lastMessage).toBeVisible({ timeout: 5000 });
    await lastMessage.scrollIntoViewIfNeeded().catch(() => {});
    await lastMessage.click({ button: 'right' });
    if (!(await this.selector.markAsUnreadButton.isVisible({ timeout: 2500 }).catch(() => false))) {
      await this.page.keyboard.press('Escape').catch(() => {});
      await lastMessage.click({ button: 'right', force: true });
    }
    await expect(this.selector.markAsUnreadButton).toBeVisible({ timeout: 5000 });
    await this.selector.markAsUnreadButton.scrollIntoViewIfNeeded().catch(() => {});
    await this.selector.markAsUnreadButton.click({ force: true }).catch(async () => {
      await this.selector.markAsUnreadButton.evaluate(el => (el as HTMLElement).click());
    });
    await expect(this.selector.markAsUnreadButton).toBeHidden({ timeout: 3000 });
  }

  async getHeaderDM() {
    return this.selector.headerDM.first();
  }

  async openTimelineTab() {
    await this.selector.timelines.buttons.openTab.click();
    await expect(this.selector.timelines.buttons.create).toBeVisible({ timeout: 5000 });
  }

  async fillTitleAndDescription(data: { title: string; description: string }) {
    await this.selector.timelines.buttons.create.click();
    await expect(this.selector.timelines.modalInput.eventTitle).toBeVisible({ timeout: 3000 });
    await this.selector.timelines.modalInput.eventTitle.fill(data.title);
    await this.selector.timelines.modalInput.eventDescription.fill(data.description);
    const dateValue = await this.selector.timelines.modalInput.eventDate
      .inputValue()
      .catch(() => '');
    if (dateValue.trim()) {
      return dateValue.trim();
    }
    const textValue = await this.selector.timelines.modalInput.eventDate
      .textContent()
      .catch(() => '');
    return (textValue || '').trim() || new Date().toISOString().slice(0, 10);
  }

  async clickSave() {
    await this.selector.timelines.buttons.saveModal.click();
  }

  getMonthShort(month: number) {
    return new Date(0, month - 1).toLocaleString('en-US', { month: 'short' }).toUpperCase();
  }

  private parseTimelineDate(date: string): { year: string; month: string; day: string } {
    const trimmed = (date || '').trim();
    const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) {
      return {
        year: isoMatch[1],
        month: isoMatch[2].padStart(2, '0'),
        day: isoMatch[3].padStart(2, '0'),
      };
    }

    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (dmyMatch) {
      return {
        year: dmyMatch[3],
        month: dmyMatch[2].padStart(2, '0'),
        day: dmyMatch[1].padStart(2, '0'),
      };
    }

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        year: String(parsed.getFullYear()),
        month: String(parsed.getMonth() + 1).padStart(2, '0'),
        day: String(parsed.getDate()).padStart(2, '0'),
      };
    }

    const now = new Date();
    return {
      year: String(now.getFullYear()),
      month: String(now.getMonth() + 1).padStart(2, '0'),
      day: String(now.getDate()).padStart(2, '0'),
    };
  }

  async verifyEventIsVisibleOnTab(data: { title: string; description: string }, date: string) {
    const { year, month, day } = this.parseTimelineDate(date);
    const dateLocator = this.selector.timelines.eventTime.day.first();
    const monthLocator = this.selector.timelines.eventTime.month.first();
    const yearLocator = this.selector.timelines.eventTime.year.first();
    const formatMonth = this.getMonthShort(Number(month));
    const titleLocator = this.selector.timelines.eventDetail.name.first();
    const descriptionLocator = this.selector.timelines.eventDetail.description.first();

    await expect(dateLocator).toContainText(day, { timeout: 1000 });
    await expect(monthLocator).toContainText(formatMonth, { timeout: 1000 });
    await expect(yearLocator).toContainText(year, { timeout: 1000 });
    await expect(titleLocator).toContainText(data.title, { timeout: 1000 });
    await expect(descriptionLocator).toContainText(data.description, { timeout: 1000 });

    return titleLocator;
  }

  async openTimelineEventDetail(eventLocator: Locator) {
    await eventLocator.click();
    await expect(this.selector.timelines.buttons.editTitle).toBeVisible({ timeout: 3000 });
  }

  async updatetimeline() {
    const unique = Date.now().toString(36);
    const data = {
      title: `Timeline-title-${unique}`.slice(0, 20),
      description: `Timeline-description-${unique}`.slice(0, 20),
    };
    const editTitleButton = this.selector.timelines.buttons.editTitle;
    const addDescriptionButton = this.selector.timelines.buttons.addDescription;
    const inputTitle = this.selector.timelines.input.title;
    const inputDescription = this.selector.timelines.input.description;
    await editTitleButton.click();
    await expect(inputTitle).toBeVisible({ timeout: 3000 });
    await inputTitle.fill(data.title);
    await expect(inputTitle).toHaveValue(data.title);
    await addDescriptionButton.click();
    await expect(inputDescription).toBeVisible({ timeout: 3000 });
    await inputDescription.fill(data.description);
    await expect(inputDescription).toHaveValue(data.description);

    await this.selector.timelines.buttons.save.click();
    await expect(inputTitle).toBeHidden({ timeout: 3000 });
    await this.selector.timelines.buttons.back.click();
    return data;
  }

  async openCalendar() {
    await this.selector.timelines.buttons.openCalendar.click();
    await expect(this.selector.timelines.buttons.selectedYear.first()).toBeVisible({
      timeout: 3000,
    });
  }

  async getSelectedYear(): Promise<string> {
    const year = await this.selector.timelines.buttons.selectedYear.first().textContent();
    return year?.trim() || '';
  }

  private extractYearFromDate(date: string): string {
    return this.parseTimelineDate(date).year;
  }

  async verifyEventInCalendar(
    data: { title: string; description: string },
    date: string,
    selectedYear: string
  ) {
    const eventYear = this.extractYearFromDate(date);

    if (eventYear !== selectedYear) {
      throw new Error(`Year mismatch: event=${eventYear}, selected=${selectedYear}`);
    }

    const titleLocator = this.selector.timelines.card.title.filter({
      hasText: data.title,
    });

    const descriptionLocator = this.selector.timelines.card.description.filter({
      hasText: data.description,
    });

    await titleLocator.first().waitFor({ state: 'visible', timeout: 5000 });
    await descriptionLocator.first().waitFor({ state: 'visible', timeout: 5000 });
  }

  async isCallButtonVisibleOnGroupHeader(): Promise<boolean> {
    try {
      await this.selector.dmHeaderCallAction.first().waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  async isVideoCallButtonVisibleOnGroupHeader(): Promise<boolean> {
    try {
      await this.selector.dmHeaderVideoCallAction
        .first()
        .waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  async uploadAttachmentToTimelineEvent() {
    const fileSizeHelpers = new FileSizeTestHelpers(this.page);
    const file = await fileSizeHelpers.createFileWithSize(
      'timeline_attachment',
      5 * 1024 * 1024,
      'jpg'
    );
    const result = await fileSizeHelpers.uploadByTypeAndVerify(file, UploadType.TIMELINE, true);
    expect(result.success).toBe(true);
  }

  async openCreatePoll() {
    await expect(this.selector.polls.button.openModal).toBeVisible({ timeout: 5000 });
    await this.selector.polls.button.openModal.click();
    const createPollOpt = this.selector.polls.button.option
      .filter({ hasText: /Create Poll|Bình chọn/i })
      .first();
    await expect(createPollOpt).toBeVisible({ timeout: 5000 });
    await createPollOpt.click();
    await expect(this.selector.polls.modal.input.question).toBeVisible({ timeout: 5000 });
  }

  async createPoll(question: string, answers: string[], allowMulti = false) {
    await this.selector.polls.modal.input.question.fill(question);
    for (let i = 0; i < answers.length; i++) {
      if (i > 0) {
        await this.selector.polls.modal.button.addAnswer.click();
      }

      await this.selector.polls.modal.input.answer.nth(i).fill(answers[i]);
    }

    if (allowMulti) {
      await this.selector.polls.modal.input.allowMultiAnswer.click();
    }
    const hasDedicatedPostBtn = await this.selector.polls.modal.button.post
      .isVisible({ timeout: 2000 })
      .catch(() => false);
    const postBtn = hasDedicatedPostBtn
      ? this.selector.polls.modal.button.post.first()
      : this.page.locator('button:has-text("Post"), button:has-text("Create")').last();
    await expect(postBtn).toBeEnabled({ timeout: 5000 });
    await postBtn.click();
    const isModalHidden = await this.selector.polls.modal.input.question
      .waitFor({ state: 'hidden', timeout: 4000 })
      .then(() => true)
      .catch(() => false);
    if (!isModalHidden && (await postBtn.isVisible().catch(() => false))) {
      await postBtn.click({ force: true }).catch(() => {});
      await this.selector.polls.modal.input.question
        .waitFor({ state: 'hidden', timeout: 5000 })
        .catch(() => {});
    }
    await this.page.waitForTimeout(1000);
  }

  private async scrollChatToBottom(): Promise<void> {
    await this.page
      .evaluate(() => {
        const scrollables = Array.from(document.querySelectorAll('*'));
        for (const el of scrollables) {
          if (el.scrollHeight > el.clientHeight && el.clientHeight > 200) {
            el.scrollTop = el.scrollHeight;
          }
        }
      })
      .catch(() => {});
  }

  async verifyPollCard(question: string, answers: string[]) {
    const pollCard = this.selector.polls.card;

    await this.scrollChatToBottom();
    const targetQuestion = this.page
      .locator('[data-e2e="poll-card-question"]')
      .filter({ hasText: question.trim() })
      .last();
    await expect(targetQuestion.or(pollCard.question).last()).toContainText(question.trim(), {
      timeout: 15000,
    });

    for (let i = 0; i < answers.length; i++) {
      const answerLocator = pollCard.answer.nth(i);
      await answerLocator.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      await expect(answerLocator).toContainText(answers[i].trim(), { timeout: 5000 });
    }

    await pollCard.totalVotes.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    await expect(pollCard.totalVotes).toBeVisible();
    await expect(pollCard.button.vote).toBeVisible();
  }

  async votePollByIndex(answerIndex: number) {
    const answer = this.selector.polls.card.answer.nth(answerIndex);
    await answer.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    await expect(answer).toBeVisible();
    await answer.click();

    await this.selector.polls.card.button.vote
      .scrollIntoViewIfNeeded({ timeout: 3000 })
      .catch(() => {});
    await this.selector.polls.card.button.vote.click();
  }

  async verifyUserVoted(index: number) {
    const answer = this.selector.polls.card.answer.nth(index);
    const voted = answer.locator(this.selector.polls.card.voted);
    await expect(voted).toBeVisible({ timeout: 3000 });
    const removeVoteBtn = this.selector.polls.card.button.removeVote;
    await expect(removeVoteBtn).toBeVisible();
  }

  async retractVote() {
    const removeVoteBtn = this.selector.polls.card.button.removeVote;
    await expect(removeVoteBtn).toBeVisible();
    await removeVoteBtn.click();
    await expect(this.selector.polls.card.button.vote).toBeVisible({ timeout: 5000 });
  }

  async togglePollResults() {
    const showResultBtn = this.selector.polls.card.button.showResult;
    if (await showResultBtn.isVisible()) {
      await showResultBtn.click();
    }
  }

  async endPoll() {
    await this.selector.polls.card.question
      .scrollIntoViewIfNeeded({ timeout: 3000 })
      .catch(() => {});
    await this.selector.polls.card.question.click({ button: 'right' });
    await this.selector.polls.button.endPoll.click();
    await expect(this.selector.polls.card.ended).toBeVisible({ timeout: 5000 });
  }

  async verifyEndPollOptionVisible() {
    await this.selector.polls.card.question
      .scrollIntoViewIfNeeded({ timeout: 3000 })
      .catch(() => {});
    await this.selector.polls.card.question.click({ button: 'right' });
    const endPollButton = this.selector.polls.button.endPoll;
    return await endPollButton.isVisible({ timeout: 1000 });
  }

  async verifyPollEnded() {
    await expect(this.selector.polls.card.ended).toBeVisible();
  }

  async openSharedFiles(): Promise<void> {
    await this.selector.headerGalleryButton.click();
    const filesTab = this.page.locator('[data-e2e="chat-channel_message-header-button-file"]');
    await expect(filesTab).toBeVisible({ timeout: 5000 });
    await filesTab.click();
    await expect(this.selector.sharedFiles.item.first()).toBeVisible({ timeout: 5000 });
  }

  async verifySharedFileExists(fileName: string, sharedBy?: string): Promise<void> {
    const fileItem = this.selector.sharedFiles.item
      .filter({ has: this.selector.sharedFiles.fileName.filter({ hasText: fileName }) })
      .last();

    await expect(fileItem).toBeVisible({ timeout: 5000 });
    await expect(fileItem.locator(this.selector.sharedFiles.fileName)).toHaveText(fileName);

    const sharedDetails = fileItem.locator(this.selector.sharedFiles.byTime);
    await expect(sharedDetails).toBeVisible();
    if (sharedBy) {
      await expect(sharedDetails).toContainText(`Shared by ${sharedBy}`);
    }
  }

  async clickShareContactButtonOnShortProfile() {
    const shareContactButton = this.page.locator(
      generateE2eSelector('short_profile.action.button.share_contact')
    );
    await expect(shareContactButton).toBeVisible({ timeout: 3000 });
    await shareContactButton.click();
  }
}
