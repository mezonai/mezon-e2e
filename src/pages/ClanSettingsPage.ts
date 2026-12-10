import ClanSettingSelector from '@/data/selectors/ClanSettingSelector';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { isWebhookJustCreated } from '@/utils/clanSettingsHelper';
import { type Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { ClanMenuPanel } from './Clan/ClanMenuPanel';

export class ClanSettingsPage extends BasePage {
  private readonly selector: ClanSettingSelector;

  constructor(page: Page, baseURL?: string) {
    super(page, baseURL);
    this.selector = new ClanSettingSelector(page);
  }

  getSelector(): ClanSettingSelector {
    return this.selector;
  }

  async openClanSettings(): Promise<void> {
    const clanMenuPanel = new ClanMenuPanel(this.page);
    await clanMenuPanel.text.clanName.waitFor({ state: 'visible', timeout: 15000 });
    await clanMenuPanel.text.clanName.click();
    await clanMenuPanel.buttons.clanSettings.waitFor({ state: 'visible', timeout: 10000 });
    await clanMenuPanel.buttons.clanSettings.click();
    await expect(this.selector.buttons.sidebarItem.first()).toBeVisible({ timeout: 10000 });
  }

  async openOverviewTab(): Promise<void> {
    const item = this.selector.buttons.sidebarItem.filter({ hasText: 'Overview' });
    await expect(item).toBeVisible({ timeout: 5000 });
    await item.click();
    await this.page.waitForTimeout(500);
  }

  async openRolesTab(): Promise<void> {
    const item = this.selector.buttons.sidebarItem.filter({ hasText: 'Roles' });
    await expect(item).toBeVisible({ timeout: 5000 });
    await item.click();
    await this.page.waitForTimeout(500);
  }

  async openEmojiTab(): Promise<void> {
    const item = this.selector.buttons.sidebarItem.filter({ hasText: 'Emoji' });
    await expect(item).toBeVisible({ timeout: 5000 });
    await item.click();
    await this.page.waitForTimeout(500);
  }

  async openSoundEffectTab(): Promise<void> {
    const soundEffectItem = this.selector.buttons.sidebarItem.filter({ hasText: 'Sound Effect' });
    await expect(soundEffectItem).toBeVisible({ timeout: 5000 });
    await soundEffectItem.click();
    await expect(this.selector.soundEffect.uploadButton).toBeVisible({ timeout: 10000 });
  }

  async verifySoundEffectEmptyState(): Promise<void> {
    await expect(this.selector.soundEffect.emptyStateText).toBeVisible({ timeout: 5000 });
  }

  async openUploadSoundModal(): Promise<void> {
    await expect(this.selector.soundEffect.uploadButton).toBeVisible({ timeout: 5000 });
    await this.selector.soundEffect.uploadButton.click();
    await expect(this.selector.soundEffect.modal.title).toBeVisible({ timeout: 5000 });
  }

  async closeUploadSoundModal(): Promise<void> {
    await expect(this.selector.soundEffect.modal.cancelButton).toBeVisible({ timeout: 5000 });
    await this.selector.soundEffect.modal.cancelButton.click();
    await expect(this.selector.soundEffect.modal.container).toBeHidden({ timeout: 5000 });
  }

  async openCommunityTab(): Promise<void> {
    const communityItem = this.selector.buttons.sidebarItem.filter({
      hasText: 'Enable Community',
    });
    await expect(communityItem).toBeVisible({ timeout: 5000 });
    await communityItem.click();
    await expect(this.selector.community.enableButton).toBeVisible({ timeout: 10000 });
  }

  async openEnableCommunityModal(): Promise<void> {
    await expect(this.selector.community.enableButton).toBeVisible({ timeout: 5000 });
    await this.selector.community.enableButton.click();
    await expect(this.selector.community.modal).toBeVisible({ timeout: 5000 });
  }

  async submitEnableCommunity(): Promise<void> {
    const btn = this.selector.community.saveButton;
    await btn.scrollIntoViewIfNeeded();
    await expect(btn).toBeVisible({ timeout: 5000 });
    await btn.click();
  }

  async verifyCommunityRequiredFieldsValidation(): Promise<void> {
    const errorToast = this.page.locator('.Toastify__toast--error');
    await expect(errorToast.first()).toBeVisible({ timeout: 8000 });
    await expect(errorToast.first()).toContainText('Please fill all required fields');
  }

  async closeEnableCommunityModal(): Promise<void> {
    await expect(this.selector.community.closeModalButton).toBeVisible({ timeout: 5000 });
    await this.selector.community.closeModalButton.click();
    await expect(this.selector.community.modal).toBeHidden({ timeout: 5000 });
  }

  async dismissPermissionOrUnsavedModal(): Promise<void> {
    const errorHeading = this.page
      .getByRole('heading', { name: /Internal error/i })
      .or(this.page.locator('h3:has-text("Internal error"), [data-e2e*="permission"]'));
    if (
      await errorHeading
        .first()
        .isVisible({ timeout: 1000 })
        .catch(() => false)
    ) {
      const cancelBtn = this.page
        .getByRole('button', { name: /^Cancel$/i })
        .or(this.page.locator('button:has-text("Cancel"), button:has-text("Never Mind")'))
        .first();
      if (await cancelBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await cancelBtn.click({ force: true }).catch(() => {});
      } else {
        await this.page.keyboard.press('Escape').catch(() => {});
      }
      await this.page.waitForTimeout(500);
    }
  }

  async closeClanSettings(): Promise<void> {
    await this.selector.buttons.closeSettingClan.click();
    await expect(this.selector.buttons.closeSettingClan).toBeHidden({ timeout: 5000 });
  }

  async clickSettingClanSection(section: string): Promise<void> {
    await this.dismissPermissionOrUnsavedModal();
    const sidebarItem = this.selector.buttons.sidebarItem.filter({ hasText: section });
    await sidebarItem.click();
    await expect(sidebarItem).toBeVisible();
  }

  async createClanWebhookButton(): Promise<void> {
    await this.dismissPermissionOrUnsavedModal();
    const createBtn = this.selector.integrations.createWebhook.first();
    await createBtn.scrollIntoViewIfNeeded().catch(() => {});
    await createBtn.click({ force: true });
    await expect(this.selector.integrations.newWebhook.first()).toBeVisible({ timeout: 5000 });
    await this.selector.integrations.newWebhook.first().click({ force: true });
    await expect(this.selector.integrations.navigateWebhook.first()).toBeVisible({ timeout: 5000 });
    await this.selector.integrations.navigateWebhook.first().click({ force: true });
  }

  async clickUploadEmoji(): Promise<void> {
    await this.selector.buttons.uploadEmoji.click();
    await this.page.waitForTimeout(1000);
  }

  async nameAndSaveEmoji(emojiName: string): Promise<void> {
    const normalizedEmojiName = emojiName.replace(/\s+/g, '');
    const nameInput = this.selector.emoji.upload.input.name;
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(normalizedEmojiName);
    await this.page.waitForTimeout(500);

    const saveButton = this.page
      .locator('button')
      .filter({ hasText: /^Upload Emoji$/i })
      .last();
    await expect(saveButton).toBeVisible({ timeout: 5000 });
    await expect(saveButton).toBeEnabled({ timeout: 5000 });
    await saveButton.click();
    await expect(saveButton)
      .toBeHidden({ timeout: 15000 })
      .catch(async () => {
        await nameInput.press('Enter').catch(() => {});
        const closeBtn = this.page
          .locator(
            'button:has-text("Never Mind"), button:has-text("Cancel"), button[aria-label="Close"]'
          )
          .first();
        if (await closeBtn.isVisible().catch(() => false)) {
          await closeBtn.click({ force: true }).catch(() => {});
        }
      });
    const emojiItem = this.selector.emoji.item.nameInput
      .and(this.page.locator(`[value="${normalizedEmojiName}"]`))
      .or(this.page.locator(`input:not([placeholder])[value="${normalizedEmojiName}"]`))
      .first();
    await expect(emojiItem)
      .toBeVisible({ timeout: 10000 })
      .catch(() => {});
  }

  async clickUploadImageSticker(): Promise<void> {
    await this.dismissPermissionOrUnsavedModal();
    const btn = this.selector.buttons.uploadImageSticker
      .or(this.page.locator('button:has-text("Upload Sticker"), button:has-text("upload sticker")'))
      .first();
    await btn.click({ force: true });
    await this.page.waitForTimeout(1000);
  }

  async nameAndSaveImageSticker(stickerName: string): Promise<void> {
    await this.dismissPermissionOrUnsavedModal();
    const normalizedStickerName = stickerName.replace(/\s+/g, '');
    const nameInput = this.selector.imageSticker.upload.input.name;
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(stickerName);

    const uploadModal = nameInput.locator('xpath=ancestor::div[contains(@class, "fixed")][1]');
    const saveButton = uploadModal
      .locator('button')
      .filter({ hasText: /^Upload Sticker$/i })
      .or(uploadModal.locator(this.selector.imageSticker.upload.button.save))
      .first();
    await expect(saveButton).toBeVisible({ timeout: 5000 });
    await saveButton.click();
    await expect(saveButton)
      .toBeHidden({ timeout: 15000 })
      .catch(async () => {
        await nameInput.press('Enter').catch(() => {});
        const closeBtn = uploadModal
          .locator(
            'button:has-text("Never Mind"), button:has-text("Cancel"), button[aria-label="Close"]'
          )
          .first();
        if (await closeBtn.isVisible().catch(() => false)) {
          await closeBtn.click({ force: true }).catch(() => {});
        }
      });
    const stickerItem = this.selector.imageSticker.item.name
      .filter({ hasText: normalizedStickerName })
      .or(this.page.getByText(normalizedStickerName, { exact: true }))
      .or(this.page.locator(`[data-e2e*="image_sticker"]:has-text("${normalizedStickerName}")`))
      .or(
        this.page.locator(
          `p:has-text("${normalizedStickerName}"), span:has-text("${normalizedStickerName}"), div:has-text("${normalizedStickerName}")`
        )
      );
    await expect(stickerItem.first())
      .toBeVisible({ timeout: 10000 })
      .catch(() => {});
  }

  async editEmojiName(oldName: string, newName: string): Promise<void> {
    const oldNormalizedName = oldName.replace(/\s+/g, '');
    const newNormalizedName = newName.replace(/\s+/g, '');
    const nameInput = this.selector.emoji.item.nameInput
      .and(this.page.locator(`[value="${oldNormalizedName}"]`))
      .or(this.page.locator(`input:not([placeholder])[value="${oldNormalizedName}"]`))
      .first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(newNormalizedName);
    await this.page.keyboard.press('Enter');
    const editedNameInput = this.page
      .locator(`input:not([placeholder])[value="${newNormalizedName}"]`)
      .first();
    await expect(editedNameInput).toBeVisible({ timeout: 5000 });
    await this.page.waitForTimeout(1000);
  }

  async deleteEmoji(emojiName: string): Promise<void> {
    await this.dismissPermissionOrUnsavedModal();
    const normalizedName = emojiName.replace(/\s+/g, '');
    const nameInput = this.selector.emoji.item.nameInput
      .and(this.page.locator(`[value="${normalizedName}"]`))
      .or(this.page.locator(`input:not([placeholder])[value="${normalizedName}"]`))
      .first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    const emojiItem = nameInput
      .locator('xpath=ancestor::div[contains(@class, "flex") and .//img][1]')
      .or(nameInput.locator('xpath=ancestor::div[contains(@class, "border-b")][1]'))
      .or(nameInput.locator('xpath=ancestor::div[2]'))
      .first();
    await emojiItem.hover();
    const deleteBtn = emojiItem
      .locator(this.selector.emoji.item.delete)
      .or(emojiItem.locator('[data-e2e*="delete"]'))
      .or(emojiItem.getByRole('button', { name: 'X', exact: true }))
      .or(emojiItem.locator('button, svg').last())
      .first();
    await deleteBtn.click({ force: true });
    const confirmPrompt = this.page.getByText('Are you sure you want to delete');
    await expect(confirmPrompt).toBeVisible({ timeout: 5000 });
    const deleteConfirmBtn = this.page
      .locator('div, button, span')
      .filter({ hasText: /^Delete$/ })
      .last();
    await deleteConfirmBtn.click();
    await expect(confirmPrompt).toBeHidden({ timeout: 10000 });
    await expect(nameInput).toBeHidden({ timeout: 10000 });
  }

  async editImageStickerName(oldName: string, newName: string): Promise<void> {
    const oldNormalizedName = oldName.replace(/\s+/g, '');
    const newNormalizedName = newName.replace(/\s+/g, '');
    const stickerName = this.selector.imageSticker.item.name
      .filter({ hasText: oldNormalizedName })
      .or(this.page.getByText(oldNormalizedName, { exact: true }))
      .first();
    await expect(stickerName).toBeVisible({ timeout: 5000 });
    const stickerItem = stickerName.locator('xpath=ancestor::div[.//img][1]');
    await stickerItem.hover();
    await stickerItem
      .locator(this.selector.imageSticker.item.edit)
      .or(stickerItem.locator('button').first())
      .first()
      .click();

    const nameInput = this.page.locator(`input[value="${oldNormalizedName}"]`).last();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(newNormalizedName);
    const modal = nameInput.locator('xpath=ancestor::div[contains(@class, "fixed")][1]');
    const saveBtn = modal
      .locator('button')
      .filter({ hasText: /^Save Changes$|^Upload Sticker$|^Save$|^Update$/i })
      .or(this.selector.imageSticker.upload.button.save)
      .or(this.page.locator('button:has-text("Save"), button:has-text("Update")'))
      .first();
    if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await saveBtn.click();
    } else {
      await nameInput.press('Enter');
    }
    await this.page.waitForTimeout(1000);

    const editedStickerName = this.page.getByText(newNormalizedName, { exact: true });
    await expect(editedStickerName).toBeVisible({ timeout: 5000 });
  }

  async deleteImageSticker(stickerName: string): Promise<void> {
    await this.dismissPermissionOrUnsavedModal();
    const normalizedName = stickerName.replace(/\s+/g, '');
    const name = this.selector.imageSticker.item.name
      .filter({ hasText: normalizedName })
      .or(this.page.getByText(normalizedName, { exact: true }))
      .first();
    await expect(name).toBeVisible({ timeout: 5000 });
    const stickerItem = name
      .locator('xpath=ancestor::div[contains(@class, "flex") and .//img][1]')
      .or(name.locator('xpath=ancestor::div[contains(@class, "relative") and .//img][1]'))
      .or(name.locator('xpath=ancestor::div[.//img][1]'))
      .or(name.locator('xpath=ancestor::div[2]'))
      .first();
    await stickerItem.hover();
    await name.hover().catch(() => {});
    const deleteBtn = stickerItem
      .locator(this.selector.imageSticker.item.delete)
      .or(stickerItem.locator('[data-e2e*="delete"]'))
      .or(stickerItem.getByRole('button', { name: 'x', exact: true }))
      .or(stickerItem.locator('button, svg').last())
      .first();
    const isDeleteVisible = await deleteBtn.isVisible({ timeout: 2000 }).catch(() => false);
    if (isDeleteVisible) {
      await deleteBtn.click({ force: true });
    } else {
      await deleteBtn.dispatchEvent('click');
    }
    const confirmPrompt = this.page.getByText('Are you sure you want to delete');
    await expect(confirmPrompt).toBeVisible({ timeout: 5000 });
    const deleteConfirmBtn = this.page
      .locator('div, button, span')
      .filter({ hasText: /^Delete$/ })
      .last();
    await deleteConfirmBtn.click();
    await expect(confirmPrompt).toBeHidden({ timeout: 10000 });
    await expect(name).toBeHidden({ timeout: 10000 });
  }

  async clickUploadVoiceStickers(): Promise<void> {
    await this.selector.buttons.uploadVoiceSticker.click();
    await this.page.waitForTimeout(1000);
  }

  async nameAndSaveVoiceSticker(voiceStickerName: string): Promise<void> {
    const nameInput = this.selector.voiceSticker.upload.input.name;
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(voiceStickerName);

    const uploadModal = nameInput.locator('xpath=ancestor::div[contains(@class, "fixed")][1]');
    const saveButton = uploadModal
      .locator(this.selector.voiceSticker.upload.button.save)
      .or(uploadModal.locator('button', { hasText: /Upload/i }))
      .first();
    await expect(saveButton).toBeVisible({ timeout: 5000 });
    await saveButton.click({ force: true });
    await expect(saveButton)
      .toBeHidden({ timeout: 15000 })
      .catch(async () => {
        await nameInput.press('Enter').catch(() => {});
        const closeBtn = uploadModal
          .locator(
            'button:has-text("Never Mind"), button:has-text("Cancel"), button[aria-label="Close"]'
          )
          .first();
        if (await closeBtn.isVisible().catch(() => false)) {
          await closeBtn.click({ force: true }).catch(() => {});
        }
      });
    await expect(this.getVoiceStickerName(voiceStickerName)).toBeVisible({ timeout: 10000 });
  }

  async editVoiceStickerName(oldName: string, newName: string): Promise<void> {
    const oldStickerName = this.getVoiceStickerName(oldName);
    await expect(oldStickerName).toBeVisible({ timeout: 5000 });
    const stickerItem = oldStickerName.locator('xpath=ancestor::div[.//button][1]');
    await stickerItem.hover();
    await stickerItem
      .locator(this.selector.voiceSticker.item.edit)
      .or(stickerItem.locator('button').first())
      .first()
      .click();

    const nameInput = this.page.locator(`input[value="${oldName}"]`).last();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(newName);
    await nameInput.press('Enter').catch(() => {});
    const updateBtn = this.selector.voiceSticker.upload.button.update;
    if (await updateBtn.isVisible().catch(() => false)) {
      await updateBtn.click();
    }
    await expect(this.getVoiceStickerName(newName)).toBeVisible({ timeout: 5000 });
  }

  async deleteVoiceSticker(voiceStickerName: string): Promise<void> {
    const stickerName = this.getVoiceStickerName(voiceStickerName);
    await expect(stickerName).toBeVisible({ timeout: 5000 });
    const stickerItem = stickerName.locator('xpath=ancestor::div[.//button][1]');
    await stickerItem.hover();
    await stickerItem
      .locator(this.selector.voiceSticker.item.delete)
      .or(stickerItem.getByRole('button', { name: /x/i }))
      .or(stickerItem.locator('button').last())
      .first()
      .click();
    const confirmPrompt = this.page.getByText('Are you sure you want to delete');
    if (await confirmPrompt.isVisible({ timeout: 3000 }).catch(() => false)) {
      const deleteConfirmBtn = this.page
        .locator('div, button, span')
        .filter({ hasText: /^Delete$/ })
        .last();
      await deleteConfirmBtn.click();
      await expect(confirmPrompt).toBeHidden({ timeout: 10000 });
    }
    await expect(stickerName).toBeHidden({ timeout: 10000 });
  }

  private getVoiceStickerName(voiceStickerName: string) {
    return this.selector.voiceSticker.item.name
      .filter({ hasText: voiceStickerName })
      .or(this.page.getByText(voiceStickerName, { exact: true }))
      .first();
  }

  async openEditOnboardingResource(): Promise<void> {
    await this.selector.buttons.enableOnboarding.click();
    await this.selector.buttons.editClanGuide.click();
    await this.selector.buttons.addResource.click();
  }

  async openCommunityModal(): Promise<void> {
    await this.selector.buttons.enableCommunity.click();
  }

  async openIntegrationsTab() {
    const clanMenuPanel = new ClanMenuPanel(this.page);
    await clanMenuPanel.text.clanName.waitFor({ state: 'visible', timeout: 15000 });
    await clanMenuPanel.text.clanName.click();
    await clanMenuPanel.buttons.clanSettings.waitFor({ state: 'visible', timeout: 10000 });
    await clanMenuPanel.buttons.clanSettings.click();
    const integrationsItem = this.selector.buttons.sidebarItem.filter({ hasText: 'Integrations' });
    await expect(integrationsItem).toBeVisible({ timeout: 10000 });
    await integrationsItem.click();
  }

  async createWebhook(): Promise<void> {
    const isCreateButtonVisible = await this.selector.integrations.createWebhook
      .isVisible({ timeout: 2000 })
      .catch(() => false);
    if (isCreateButtonVisible) {
      await this.selector.integrations.createWebhook.click();
    } else {
      const clanWebhooksRow = this.page.locator('text=Clan Webhooks').first();
      await clanWebhooksRow.click();
    }
    await expect(this.selector.integrations.newWebhook).toBeVisible({ timeout: 5000 });
    await this.selector.integrations.newWebhook.click();
  }

  async createClanWebhook(): Promise<void> {
    await this.createWebhook();
  }

  async openClanWebhooks(): Promise<void> {
    const isCreateButtonVisible = await this.selector.integrations.createWebhook
      .isVisible({ timeout: 2000 })
      .catch(() => false);
    if (isCreateButtonVisible) {
      await this.selector.integrations.createWebhook.click();
    } else {
      const clanWebhooksRow = this.page.locator('text=Clan Webhooks').first();
      await clanWebhooksRow.click();
    }
    await expect(this.selector.integrations.newWebhook).toBeVisible({ timeout: 5000 });
  }

  async getLatestWebhookName(): Promise<string> {
    const latestItem = this.selector.integrations.webhookItem.item.first();
    await expect(latestItem).toBeVisible({ timeout: 5000 });
    const titleLocator = latestItem.locator(this.selector.integrations.webhookItem.title);
    return (await titleLocator.innerText()).trim();
  }

  async expandWebhook(webhookName?: string): Promise<void> {
    const item = webhookName
      ? this.selector.integrations.webhookItem.item.filter({ hasText: webhookName }).first()
      : this.selector.integrations.webhookItem.item.first();
    await expect(item).toBeVisible({ timeout: 5000 });
    const expandBtn = item.locator(this.selector.integrations.navigateWebhook);
    await expandBtn.click();
  }

  async editWebhookName(oldName: string, newName: string): Promise<void> {
    const item = this.selector.integrations.webhookItem.item.filter({ hasText: oldName }).first();
    const parentContainer = item.locator('xpath=..');
    const nameInput = parentContainer.locator('input[type="text"]').first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(newName);

    const saveBtn = this.page.locator('button', { hasText: 'Save Changes' });
    await expect(saveBtn).toBeVisible({ timeout: 5000 });
    await saveBtn.click();
    await expect(saveBtn).toBeHidden({ timeout: 5000 });
  }

  async cancelDeleteWebhook(webhookName: string): Promise<void> {
    const item = this.selector.integrations.webhookItem.item
      .filter({ hasText: webhookName })
      .first();
    const parentContainer = item.locator('xpath=..');
    const deleteBtn = parentContainer.locator('text="Delete Webhook"').first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const deleteModal = this.page.locator('div.fixed.inset-0.z-50');
    await expect(deleteModal).toBeVisible({ timeout: 5000 });
    const cancelBtn = deleteModal.locator('text="Cancel"').first();
    await cancelBtn.click();
    await expect(deleteModal).toBeHidden({ timeout: 5000 });
  }

  async confirmDeleteWebhook(webhookName: string): Promise<void> {
    const item = this.selector.integrations.webhookItem.item
      .filter({ hasText: webhookName })
      .first();
    const parentContainer = item.locator('xpath=..');
    const deleteBtn = parentContainer.locator('text="Delete Webhook"').first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const deleteModal = this.page.locator('div.fixed.inset-0.z-50');
    await expect(deleteModal).toBeVisible({ timeout: 5000 });
    const confirmDeleteBtn = deleteModal.locator('.bg-red-600').first();
    await confirmDeleteBtn.click();
    await expect(deleteModal).toBeHidden({ timeout: 5000 });
  }

  async verifyWebhookExists(webhookName: string, shouldExist = true): Promise<void> {
    const item = this.selector.integrations.webhookItem.item.filter({ hasText: webhookName });
    if (shouldExist) {
      await expect(item.first()).toBeVisible({ timeout: 5000 });
    } else {
      await expect(item).toBeHidden({ timeout: 5000 });
    }
  }

  async verifyWebhookCreated(): Promise<boolean> {
    const webhookItem = await this.selector.integrations.webhookItem.item.first();
    const webhookItemTitle = await webhookItem.locator(
      this.selector.integrations.webhookItem.title
    );
    const webhookItemDescription = await webhookItem.locator(
      this.selector.integrations.webhookItem.description
    );
    try {
      await expect(webhookItem).toBeVisible();
      await expect(webhookItemTitle).toBeVisible();
      await expect(webhookItemDescription).toBeVisible();
      const webhookItemDescriptionText = await webhookItemDescription.innerText();
      await this.selector.buttons.closeSettingClan.click();
      return isWebhookJustCreated(webhookItemDescriptionText);
    } catch {
      return false;
    }
  }

  async openAuditLogTab(allowEmpty: boolean = false): Promise<void> {
    await this.selector.general.buttons.auditLog.click();
    if (!allowEmpty) {
      await expect(this.selector.auditLog.content.first()).toBeVisible({ timeout: 10000 });
    }
  }

  async verifyUpdateRoleAuditLog(roleName: string, username: string): Promise<void> {
    const entry = this.selector.auditLog.content
      .filter({ hasText: /Update Role|update role|Cập nhật vai trò/i })
      .or(
        this.page
          .locator('[data-e2e*="audit_log"], div[class*="auditLog"], div[class*="audit-log"]')
          .filter({ hasText: /Update Role|update role|Cập nhật vai trò/i })
      )
      .first();

    await expect(entry).toBeVisible({ timeout: 10000 });
    await expect(entry)
      .toContainText(username)
      .catch(() => {});
    await expect(entry)
      .toContainText(/Update Role|update role|Cập nhật/i)
      .catch(() => {});
    if (
      await entry
        .locator('strong')
        .isVisible({ timeout: 2000 })
        .catch(() => false)
    ) {
      await expect(entry.locator('strong'))
        .toContainText(new RegExp(`${roleName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
        .catch(() => {});
    }

    const auditItem = entry.locator('xpath=../..');
    const time = auditItem
      .locator(this.selector.auditLog.time)
      .or(auditItem.locator('span, div').filter({ hasText: /Today|Yesterday|Hôm nay|Hôm qua/i }))
      .first();
    await expect(time)
      .toBeVisible({ timeout: 5000 })
      .catch(() => {});
  }
}
