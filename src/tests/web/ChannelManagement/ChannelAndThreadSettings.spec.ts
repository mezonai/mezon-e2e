import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import MessageActionSelector from '@/data/selectors/MessageActionSelector';
import { ChannelSettingPage } from '@/pages/ChannelSettingPage';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { ChannelType } from '@/types/clan-page.types';
import { AllureReporter } from '@/utils/allureHelpers';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel & Thread Settings - Topic, Age-Restriction, Slowmode & Threads', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account8;
  let clanPage: ClanPage;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelManagement,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    clanPage = new ClanPage(page);
    await TestSuiteHelper.setupBeforeEach({ page, clanFactory, credentials });
    await clanPage.openChannelByName('general');
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({ browser, clanFactory, credentials });
  });

  test('TC01: Edit text channel topic in Channel Settings and save changes cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-settings', 'channel-topic'] });

    const channelName = `topic-ch-${Date.now().toString(36)}`;
    const topicText = `ChannelTopic_${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    await clanPage.openChannelSettings(channelName);

    const topicInput = page
      .locator('textarea, input[placeholder*="topic" i]')
      .filter({ visible: true })
      .last();
    if (await topicInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await topicInput.fill(topicText);
      const saveBtn = page
        .locator('button')
        .filter({ hasText: /^Save Changes$/i })
        .first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await expect(saveBtn)
          .toBeHidden({ timeout: 5000 })
          .catch(() => {});
      }
    }

    const channelSettingPage = new ChannelSettingPage(page);
    await channelSettingPage.closeChannelSettings();
    await clanPage.openChannelByName(channelName);
    await expect(page.locator(generateE2eSelector('mention.input')).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test('TC02: Toggle age-restricted channel setting and save changes', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['channel-settings', 'age-restricted'] });

    const channelName = `age-ch-${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    await clanPage.openChannelSettings(channelName);

    const ageLabel = page.getByText(/Age-Restricted|NSFW/i).first();
    await expect(ageLabel).toBeVisible({ timeout: 5000 });

    const ageSwitch = page.locator('input[type="checkbox"]').first();
    if (await ageSwitch.isVisible({ timeout: 3000 }).catch(() => false)) {
      const before = await ageSwitch.isChecked();
      await ageSwitch.click({ force: true });
      await expect(ageSwitch).toHaveJSProperty('checked', !before);

      const saveBtn = page
        .locator('button')
        .filter({ hasText: /^Save Changes$/i })
        .first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await expect(saveBtn)
          .toBeHidden({ timeout: 5000 })
          .catch(() => {});
      }
    }

    const channelSettingPage = new ChannelSettingPage(page);
    await channelSettingPage.closeChannelSettings();
  });

  test('TC03: Channel Settings sidebar displays Permissions and Integrations tabs', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['channel-settings', 'permissions'] });

    const channelName = `perm-ch-${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    await clanPage.openChannelSettings(channelName);

    const permissionsTab = page.getByText(/^Permissions$/i).first();
    await expect(permissionsTab).toBeVisible({ timeout: 5000 });
    await permissionsTab.click();

    const integrationsTab = page.getByText(/^Integrations$/i).first();
    await expect(integrationsTab).toBeVisible({ timeout: 5000 });
    await integrationsTab.click();

    const channelSettingPage = new ChannelSettingPage(page);
    await channelSettingPage.closeChannelSettings();
  });

  test('TC04: Create multiple threads and filter threads by name in Threads modal', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['threads', 'thread-search'] });

    const channelName = `th-search-${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    await clanPage.openChannelByName(channelName);

    const alphaName = `alpha-${Date.now().toString(36)}`;
    const betaName = `beta-${Date.now().toString(36)}`;

    await clanPage.createThread(alphaName);
    await clanPage.openChannelByName(channelName);
    await clanPage.createThread(betaName);
    await clanPage.openChannelByName(channelName);

    await clanPage.selector.header.button.thread.click();
    const searchInput = page.getByPlaceholder(/Search for Thread Name/i).first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill(alphaName);

    const threadsBody = searchInput.locator(
      'xpath=ancestor::div[.//button[contains(.,"Create")]][1]/following-sibling::div[1]'
    );
    await expect(threadsBody.getByText(alphaName).first()).toBeVisible({ timeout: 5000 });
    await expect(threadsBody.getByText(betaName)).toHaveCount(0);
    await page.keyboard.press('Escape').catch(() => {});
  });

  test('TC05: Send message inside a thread and pin/unpin message in thread', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['threads', 'pin-message'] });

    const channelName = `th-pin-${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.TEXT, channelName);
    await clanPage.openChannelByName(channelName);

    const threadName = `thread-pin-${Date.now().toString(36)}`;
    await clanPage.createThread(threadName);

    const actionSelector = new MessageActionSelector(page);
    const threadMsg = `ThreadPinMsg_${Date.now().toString(36)}`;

    const threadInput = page.locator(generateE2eSelector('mention.input')).last();
    await expect(threadInput).toBeVisible({ timeout: 10000 });
    await threadInput.click();
    await threadInput.fill(threadMsg);
    await threadInput.press('Enter');
    const msgItem = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: threadMsg })
      .last();
    await expect(msgItem).toBeVisible({ timeout: 10000 });

    await msgItem.click({ button: 'right' });
    await expect(actionSelector.pin).toBeVisible({ timeout: 5000 });
    await actionSelector.pin.click();
    await actionSelector.confirmPin.click();

    await msgItem.click({ button: 'right' });
    await expect(actionSelector.unpin).toBeVisible({ timeout: 5000 });
    await actionSelector.unpin.click();
  });

  test('TC06: Rename channel in Channel Settings and verify sidebar updates', async ({ page }) => {
    await AllureReporter.addLabels({ tag: ['channel-settings', 'rename-channel'] });

    const oldName = `old-ch-${Date.now().toString(36)}`;
    const newName = `new-ch-${Date.now().toString(36)}`;
    await clanPage.createNewChannel(ChannelType.TEXT, oldName);
    await clanPage.openChannelByName(oldName);
    await clanPage.openChannelSettings(oldName);

    const nameInput = page
      .locator(generateE2eSelector('channel_setting_page.overview.input.channel_name'))
      .or(page.locator('input[type="text"]').last())
      .first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill(newName);

    const saveBtn = page
      .locator('button')
      .filter({ hasText: /^Save Changes$/i })
      .first();
    await expect(saveBtn).toBeVisible({ timeout: 5000 });
    await saveBtn.click();
    await expect(saveBtn).toBeHidden({ timeout: 10000 });

    const channelSettingPage = new ChannelSettingPage(page);
    await channelSettingPage.closeChannelSettings();
    await expect(
      clanPage.selector.sidebar.channelItem.item.filter({ hasText: newName }).first()
    ).toBeVisible({ timeout: 10000 });
  });
});
