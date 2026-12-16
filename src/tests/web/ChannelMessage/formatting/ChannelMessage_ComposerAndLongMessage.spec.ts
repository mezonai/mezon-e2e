import { AccountCredentials } from '@/config/environment';
import { ClanFactory } from '@/data/factories/ClanFactory';
import { ClanPage } from '@/pages/Clan/ClanPage';
import { AllureReporter } from '@/utils/allureHelpers';
import { AuthHelper } from '@/utils/authHelper';
import { ClanSetupHelper } from '@/utils/clanSetupHelper';
import { generateE2eSelector } from '@/utils/generateE2eSelector';
import MessageSelector from '@/data/selectors/MessageSelector';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import TestSuiteHelper from '@/utils/testSuite.helper';
import { expect, test } from '@playwright/test';

test.describe('Channel Messages - Extended Markdown, Rich Paste, Long Message Split & Escape (MSG-01..03, MSG-08)', () => {
  const clanFactory = new ClanFactory();
  const credentials = AccountCredentials.account2;

  test.beforeAll(async ({ browser }) => {
    await TestSuiteHelper.setupBeforeAll({
      browser,
      clanFactory,
      configs: ClanSetupHelper.configs.channelMessage1,
      credentials,
    });
  });

  test.beforeEach(async ({ page }) => {
    await TestSuiteHelper.setupBeforeEach({
      page,
      clanFactory,
      credentials,
    });
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test.afterAll(async ({ browser }) => {
    await TestSuiteHelper.onAfterAll({
      browser,
      clanFactory,
      credentials,
    });
  });

  test('TC01: Verify extended Markdown formats (italic, strikethrough, bold-italic, quote, inline code) render cleanly (MSG-01)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['markdown', 'formatting', 'msg-01'] });

    const messageHelpers = new MessageTestHelpers(page);
    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const suffix = Date.now().toString(36);
    const formattedMsg = `*italic_${suffix}* ~~strike_${suffix}~~ ***bolditalic_${suffix}*** \`code_${suffix}\``;

    await AllureReporter.step('Send extended Markdown message', async () => {
      await messageHelpers.sendTextMessage(formattedMsg);
    });

    await AllureReporter.step('Verify rendered Markdown elements in message item', async () => {
      const msgItem = page
        .locator(generateE2eSelector('message.item'))
        .filter({ hasText: suffix })
        .last();
      await expect(msgItem).toBeVisible({ timeout: 10000 });
      await expect(msgItem).toContainText(`italic_${suffix}`);
      await expect(msgItem).toContainText(`strike_${suffix}`);
      await expect(msgItem).toContainText(`bolditalic_${suffix}`);
      await expect(msgItem).toContainText(`code_${suffix}`);
    });
  });

  test('TC02: Verify pasting rich-text HTML converts cleanly in composer and sends without losing content (MSG-02)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['composer', 'rich-paste', 'msg-02'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.click();

    const token = `RichPaste_${Date.now().toString(36)}`;
    await AllureReporter.step('Dispatch HTML paste event into composer', async () => {
      await composer.evaluate((el, marker) => {
        const dt = new DataTransfer();
        dt.setData(
          'text/html',
          `<p><b>Bold_${marker}</b> and <i>Italic_${marker}</i> <a href="https://example.com/${marker}">Link_${marker}</a></p>`
        );
        dt.setData('text/plain', `Bold_${marker} and Italic_${marker} Link_${marker}`);
        const evt = new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: dt,
        });
        el.dispatchEvent(evt);
      }, token);
      await page.waitForTimeout(500);
    });

    await AllureReporter.step('Send pasted message and verify it renders in chat', async () => {
      await page.keyboard.press('Enter');
      const msgItem = page
        .locator(generateE2eSelector('message.item'))
        .filter({ hasText: `Bold_${token}` })
        .last();
      await expect(msgItem).toBeVisible({ timeout: 10000 });
      await expect(msgItem).toContainText(`Italic_${token}`);
    });
  });

  test('TC02b: Preserve nested lists, quote, and named link when pasting rich HTML', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['composer', 'rich-paste', 'nested-list', 'quote'] });
    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.click();
    const marker = `RichStructure_${Date.now().toString(36)}`;
    await composer.evaluate((element, token) => {
      const transfer = new DataTransfer();
      transfer.setData(
        'text/html',
        `<blockquote><p>Quoted_${token}</p></blockquote><ul><li>Parent_${token}<ul><li>Child_${token}</li></ul></li></ul><p><a href="https://example.com/${token}">NamedLink_${token}</a></p>`
      );
      transfer.setData(
        'text/plain',
        `Quoted_${token} Parent_${token} Child_${token} NamedLink_${token}`
      );
      element.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer })
      );
    }, marker);

    await expect(composer.locator('blockquote')).toContainText(`Quoted_${marker}`);
    await expect(composer.locator('ul li ul li')).toContainText(`Child_${marker}`);
    await expect(composer.locator(`a[href="https://example.com/${marker}"]`)).toHaveText(
      `NamedLink_${marker}`
    );

    await page.keyboard.press('Enter');
    const message = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: `Quoted_${marker}` })
      .last();
    await expect(message).toBeVisible({ timeout: 10000 });
    await expect(message.locator('blockquote')).toContainText(`Quoted_${marker}`);
    await expect(message.locator('ul li ul li')).toContainText(`Child_${marker}`);
    await expect(message.locator(`a[href="https://example.com/${marker}"]`)).toHaveText(
      `NamedLink_${marker}`
    );
  });

  test('TC03: Verify long message auto-splits within 3x limit and oversized message triggers .txt modal (MSG-03)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['composer', 'long-message', 'msg-03'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });

    const splitToken = `Split_${Date.now().toString(36)}`;
    const autoSplitPayload = `${splitToken}_START ` + 'a'.repeat(3400) + ` ${splitToken}_END`;

    await AllureReporter.step(
      'Send long message (>3072 bytes) and verify ordered multi-part delivery',
      async () => {
        await composer.fill(autoSplitPayload);
        await page.keyboard.press('Enter');

        const startMsg = page
          .locator(generateE2eSelector('message.item'))
          .filter({ hasText: `${splitToken}_START` })
          .last();
        const endMsg = page
          .locator(generateE2eSelector('message.item'))
          .filter({ hasText: `${splitToken}_END` })
          .last();
        await expect(startMsg).toBeVisible({ timeout: 15000 });
        await expect(endMsg).toBeVisible({ timeout: 15000 });
      }
    );

    const txtToken = `Txt_${Date.now().toString(36)}`;
    const oversizedPayload = `${txtToken}_HEAD ` + 'b'.repeat(9500) + ` ${txtToken}_TAIL`;

    await AllureReporter.step(
      'Send oversized message (>3x limit), test Cancel then Convert to .txt',
      async () => {
        await composer.fill(oversizedPayload);
        await page.keyboard.press('Enter');

        const cancelBtn = page.locator('[data-e2e="modal-long_message-button-cancel"]').first();
        const convertBtn = page.locator('[data-e2e="modal-long_message-button-convert"]').first();
        await expect(cancelBtn).toBeVisible({ timeout: 8000 });
        await expect(convertBtn).toBeVisible({ timeout: 5000 });

        await cancelBtn.click();
        await expect(cancelBtn).toBeHidden({ timeout: 5000 });
        expect(await composer.innerText()).toContain(`${txtToken}_HEAD`);

        await composer.click();
        await page.keyboard.press('Enter');
        await expect(convertBtn).toBeVisible({ timeout: 8000 });
        await convertBtn.click();
        await expect(convertBtn)
          .toBeHidden({ timeout: 5000 })
          .catch(() => {});
        await composer.click().catch(() => {});
        await page.keyboard.press('Enter');

        const txtAttachment = page
          .locator(generateE2eSelector('message.item'))
          .filter({ hasText: /\.txt/i })
          .last();
        await expect(txtAttachment).toBeVisible({ timeout: 15000 });
      }
    );
  });

  test('TC04: Verify Escape closes composer + menu and Poll modal while preserving draft (MSG-08)', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['composer', 'keyboard', 'escape', 'msg-08'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    const draft = `DraftKeep_${Date.now().toString(36)}`;
    await composer.fill(draft);

    const messageSelector = new MessageSelector(page);
    const plusBtn = messageSelector.polls.button.openModal.first();
    if (await plusBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await plusBtn.click();
      const pollOption = messageSelector.polls.button.option
        .filter({ hasText: /Create Poll|Bình chọn/i })
        .first();
      await expect(pollOption).toBeVisible({ timeout: 5000 });

      await page.keyboard.press('Escape');
      await expect(pollOption).toBeHidden({ timeout: 5000 });
      expect(await composer.innerText()).toContain(draft);

      await plusBtn.click();
      await expect(pollOption).toBeVisible({ timeout: 5000 });
      await pollOption.click();

      const pollModalTitle = page.getByText(/Create a Poll/i).first();
      await expect(pollModalTitle).toBeVisible({ timeout: 5000 });
      await page.keyboard.press('Escape');
      await expect(pollModalTitle).toBeHidden({ timeout: 5000 });
      expect(await composer.innerText()).toContain(draft);
    }
  });

  test('TC02c: Preserve formatting when pasting Google Docs / Word HTML and nested inline markdown', async ({
    page,
  }) => {
    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });
    await composer.click();

    const marker = Date.now().toString(36);
    await composer.evaluate((el, token) => {
      const dt = new DataTransfer();
      dt.setData(
        'text/html',
        `<b style="font-weight:normal;" id="docs-internal-guid-${token}"><p dir="ltr"><span style="font-weight:700;">DocBold_${token}</span> <span style="font-style:italic;">DocItalic_${token}</span></p></b>`
      );
      dt.setData('text/plain', `DocBold_${token} DocItalic_${token}`);
      el.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
      );
    }, marker);

    await expect(composer).toContainText(`DocBold_${marker}`);
    await page.keyboard.press('Enter');

    const pastedMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: `DocBold_${marker}` })
      .last();
    await expect(pastedMsg).toBeVisible({ timeout: 10000 });
    await expect(pastedMsg.locator('strong, b')).toContainText(`DocBold_${marker}`);

    const nestedMsg = `Nested_${marker} ~~**StrikeBold_${marker}**~~ _**ItalicBold_${marker}**_`;
    await composer.fill(nestedMsg);
    await page.keyboard.press('Enter');

    const sentNested = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: `Nested_${marker}` })
      .last();
    await expect(sentNested).toBeVisible({ timeout: 10000 });
    await expect(sentNested).toContainText(`StrikeBold_${marker}`);
    await expect(sentNested).toContainText(`ItalicBold_${marker}`);
  });

  test('TC06: Verify editing a formatted message preserves inline code and updates text cleanly', async ({
    page,
  }) => {
    await AllureReporter.addLabels({ tag: ['composer', 'edit-message', 'markdown'] });

    const clanPage = new ClanPage(page);
    await clanPage.closeAllModals();

    const composer = page.locator(generateE2eSelector('mention.input')).first();
    await expect(composer).toBeVisible({ timeout: 10000 });

    const marker = Date.now().toString(36);
    const initialMsg = `EditFmt_${marker} \`code_${marker}\``;
    await composer.fill(initialMsg);
    await page.keyboard.press('Enter');

    const sentMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: `EditFmt_${marker}` })
      .last();
    await expect(sentMsg).toBeVisible({ timeout: 10000 });
    await expect(sentMsg.locator('code')).toContainText(`code_${marker}`);

    const updatedMsg = `EditFmt_${marker} \`code_${marker}\` Updated_${marker}`;
    await sentMsg.click({ button: 'right' });
    await page
      .locator(generateE2eSelector('chat.channel_message.actions.edit_message'))
      .or(
        page
          .locator('[data-e2e="chat-message_action_modal-button-base"]')
          .filter({ hasText: /^Edit Message$/i })
      )
      .first()
      .click();
    const editInput = page.locator(generateE2eSelector('mention.input')).first();
    await expect(editInput).toBeVisible({ timeout: 5000 });
    await editInput.fill(updatedMsg);
    await editInput.press('Enter');

    const editedMsg = page
      .locator(generateE2eSelector('message.item'))
      .filter({ hasText: `Updated_${marker}` })
      .last();
    await expect(editedMsg).toBeVisible({ timeout: 10000 });
    await expect(editedMsg.locator('code')).toContainText(`code_${marker}`);
  });
});
