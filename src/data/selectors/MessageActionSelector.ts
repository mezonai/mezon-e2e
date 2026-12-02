import { generateE2eSelector } from '@/utils/generateE2eSelector';
import { Locator, Page } from '@playwright/test';

export default class MessageActionSelector {
  private readonly items: Locator = this.page.locator(
    generateE2eSelector('chat.message_action_modal.button.base')
  );

  constructor(private readonly page: Page) {}

  readonly pin = this.items.filter({ hasText: /Pin message/i }).first();
  readonly unpin = this.items.filter({ hasText: /^Unpin Message$/i }).first();
  readonly addToInbox = this.items.filter({ hasText: /^Add To Inbox$/i }).first();
  readonly markUnread = this.items.filter({ hasText: /^Mark Unread$/i }).first();
  readonly topicDiscussion = this.items.filter({ hasText: /^Topic Discussion$/i }).first();
  readonly copyText = this.items.filter({ hasText: /^Copy Text$/i }).first();
  readonly delete = this.items.filter({ hasText: /^Delete Message$/i }).first();
  readonly edit = this.items.filter({ hasText: /^Edit Message$/i }).first();
  readonly forward = this.page
    .locator(generateE2eSelector('chat.channel_message.actions.forward_message'))
    .or(this.items.filter({ hasText: /^(Forward Message|Chuyển tiếp tin nhắn)$/i }))
    .or(
      this.page.locator(
        'div[role="menuitem"]:has-text("Forward Message"), [data-e2e*="forward_message"]'
      )
    )
    .first();
  readonly forwardAll = this.page
    .locator(generateE2eSelector('chat.message_action.button.forward_all'))
    .or(this.items.filter({ hasText: /Forward All|Chuyển tiếp tất cả/i }));
  readonly createThread = this.items.filter({ hasText: /^Create Thread$/i }).first();
  readonly confirmPin = this.page.locator(
    generateE2eSelector('chat.message_action_modal.confirm_modal.button.confirm'),
    { hasText: 'Oh yeah. Pin it' }
  );
  readonly confirmDelete = this.page.locator(
    generateE2eSelector('chat.message_action_modal.confirm_modal.button.confirm'),
    { hasText: 'Delete' }
  );
  readonly sendCoffee = this.page
    .locator(generateE2eSelector('chat.message_action.button.give_coffee'))
    .or(this.items.filter({ hasText: /Give A Coffee|Tặng cà phê/i }));
  readonly endPoll = this.page
    .locator(generateE2eSelector('chat.message_action.button.end_poll'))
    .or(this.items.filter({ hasText: /End Poll Now|Kết thúc bình chọn/i }));
}
