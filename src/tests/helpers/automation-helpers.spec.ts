import { test, expect } from '@playwright/test';
import { stat, readFile } from 'node:fs/promises';
import { FileSizeTestHelpers } from '@/utils/uploadFileHelpers';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import { ClanSettingsPage } from '@/pages/ClanSettingsPage';

test('PNG fixtures preserve requested size and decode in Chromium', async ({ page }) => {
  const helper = new FileSizeTestHelpers(page);
  try {
    for (const size of [81, 12 * 1024, 100 * 1024, 300 * 1024, 10 * 1024 * 1024]) {
      const file = await helper.createFileWithSize(`fixture-${size}`, size, 'png');
      expect((await stat(file)).size).toBe(size);
      const url = `data:image/png;base64,${(await readFile(file)).toString('base64')}`;
      const width = await page.evaluate(async src => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return img.naturalWidth;
      }, url);
      expect(width).toBeGreaterThan(0);
    }
  } finally {
    await helper.cleanupFiles();
  }
});

test('Forward targets and Send are scoped to the forward modal', async ({ page }) => {
  await page.setContent(`
    <div class="item">general</div><button>Send</button>
    <div data-e2e="modal-forward_message">
      <input data-e2e="modal-forward_message-input-search">
      <button class="channel-item" id="target">general</button>
      <button data-e2e="modal-forward_message-button-send" disabled>Send</button>
    </div>`);
  await page.evaluate(() => {
    document.querySelector('#target')!.addEventListener('click', () => {
      document.querySelector<HTMLButtonElement>(
        '[data-e2e="modal-forward_message-button-send"]'
      )!.disabled = false;
    });
    document
      .querySelector('[data-e2e="modal-forward_message-button-send"]')!
      .addEventListener('click', () => {
        document.querySelector<HTMLElement>('[data-e2e="modal-forward_message"]')!.style.display =
          'none';
      });
  });
  const helper = new MessageTestHelpers(page);
  await helper.selectForwardTarget('general');
  await helper.sendForwardMessage();
  await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeVisible();
});

test('Pinned message lookup matches the requested item before selecting first', async ({
  page,
}) => {
  await page.setContent(`<button data-e2e="chat-channel_message-header-button-pin">Pins</button>
    <div data-e2e="common-pin_message">target-marker</div>
    <div data-e2e="common-pin_message">other-marker</div>`);
  await new MessageTestHelpers(page).verifyMessagePinnedOnList('target-marker');
});

test('Emoji editing opens the name modal from the edit button', async ({ page }) => {
  await page.setContent(`<button data-e2e="clan_page-settings-emoji-item-actions-edit">:OldEmoji:</button>
    <div id="form" hidden><input data-e2e="clan_page-settings-emoji-upload-input-emoji_name" value="OldEmoji"><button id="save">Save</button></div>`);
  await page.evaluate(() => {
    document
      .querySelector('[data-e2e="clan_page-settings-emoji-item-actions-edit"]')!
      .addEventListener('click', () => {
        document.querySelector<HTMLElement>('#form')!.hidden = false;
      });
    document.querySelector('#save')!.addEventListener('click', () => {
      const name = document.querySelector<HTMLInputElement>('input')!.value;
      document.querySelector(
        '[data-e2e="clan_page-settings-emoji-item-actions-edit"]'
      )!.textContent = `:${name}:`;
      document.querySelector<HTMLElement>('#form')!.hidden = true;
    });
  });
  await new ClanSettingsPage(page).editEmojiName('OldEmoji', 'NewEmoji');
});

test('Channel Settings opens through the channel context menu', async ({ page }) => {
  const { ClanPage } = await import('@/pages/Clan/ClanPage');
  await page.setContent('<a href="#channel">test-channel</a>');
  await page.evaluate(() => {
    document.querySelector('a')!.addEventListener('contextmenu', event => {
      event.preventDefault();
      const edit = document.createElement('button');
      edit.textContent = 'Edit Channel';
      edit.onclick = () => {
        const input = document.createElement('input');
        input.setAttribute('data-e2e', 'channel_setting_page-overview-input-channel_name');
        document.body.append(input);
        edit.remove();
      };
      document.body.append(edit);
    });
  });
  await new ClanPage(page).openChannelSettings('test-channel');
});

test('Duplicate group retries a different pair, other server errors fail immediately', async ({
  page,
}) => {
  const { MessagePage } = await import('@/pages/MessagePage');
  const messagePage = new MessagePage(page);
  messagePage.openSelectFriendsModal = async () => {
    await page.setContent(
      ['Alpha', 'Bravo', 'Charlie', 'Delta']
        .map(
          name =>
            `<div data-e2e="chat-direct_message-friend_list-friend_item"><label><span data-e2e="chat-direct_message-friend_list-username_friend_item">${name}</span><input type="checkbox" value="${name}"></label></div>`
        )
        .join('') +
        '<button data-e2e="chat-direct_message-button-create_group">Create Group</button>'
    );
  };
  const selectedPairs: string[][] = [];
  messagePage.submitCreate = async () => {
    const checked = await page
      .locator('input:checked')
      .evaluateAll(inputs => inputs.map(input => (input as HTMLInputElement).value).sort());
    selectedPairs.push(checked);
    if (selectedPairs.length === 1)
      throw new Error(
        'The app displayed an error modal after the create action: Resource already exists'
      );
    await page.setContent('<div contenteditable="true" data-e2e="mention-input"></div>');
  };
  await messagePage.createGroup();
  expect(selectedPairs).toHaveLength(2);
  expect(selectedPairs[0]).not.toEqual(selectedPairs[1]);
  let calls = 0;
  messagePage.submitCreate = async () => {
    calls++;
    throw new Error('Permission denied');
  };
  await expect(messagePage.createGroup()).rejects.toThrow('Permission denied');
  expect(calls).toBe(1);
});

test('Message action menu waits for the hover Option button', async ({ page }) => {
  const { MessagePage } = await import('@/pages/MessagePage');
  await page.setContent(
    '<div data-e2e="message-item" style="height:100px;width:300px">test message</div>'
  );
  await page.evaluate(() => {
    document.querySelector('[data-e2e="message-item"]')!.addEventListener('mouseenter', () => {
      setTimeout(() => {
        if (document.querySelector('button')) return;
        const option = document.createElement('button');
        option.title = 'Option';
        option.setAttribute('data-e2e', 'chat-hover_message_actions-button-base');
        option.textContent = '...';
        option.onclick = () => {
          const item = document.createElement('div');
          item.setAttribute('data-e2e', 'chat-message_action_modal-button-base');
          item.textContent = 'Pin message';
          document.body.append(item);
        };
        document.querySelector('[data-e2e="message-item"]')!.append(option);
      }, 100);
    });
  });
  await new MessagePage(page).openMessageActions(page.locator('[data-e2e="message-item"]'));
  await expect(page.getByText('Pin message')).toBeVisible();
});

test('JPEG avatar versions decode, have exact sizes, and contain different pixels', async ({
  page,
}) => {
  const helper = new FileSizeTestHelpers(page);
  try {
    const pixels: number[][] = [];
    for (const [name, bytes] of [
      ['avatar_version_1', 100 * 1024],
      ['avatar_version_2', 150 * 1024],
    ] as const) {
      const file = await helper.createFileWithSize(name, bytes, 'jpg');
      expect((await stat(file)).size).toBe(bytes);
      const buffer = await readFile(file);
      expect(buffer.subarray(0, 2).toString('hex')).toBe('ffd8');
      pixels.push(
        await page.evaluate(
          async src => {
            const image = new Image();
            image.src = src;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            const context = canvas.getContext('2d')!;
            context.drawImage(image, 0, 0);
            return [...context.getImageData(0, 0, 1, 1).data];
          },
          `data:image/jpeg;base64,${buffer.toString('base64')}`
        )
      );
    }
    expect(pixels[0]).not.toEqual(pixels[1]);
  } finally {
    await helper.cleanupFiles();
  }
});

test('Ban duration includes days, hours and minutes', async ({ page }) => {
  const { ClanPage } = await import('@/pages/Clan/ClanPage');
  const clanPage = new ClanPage(page);
  await page.setContent('<span data-e2e="mention-banned-time">23h 59m</span>');
  await clanPage.verifyBannedTime(1, 'day');
  await page.locator('span').evaluate(element => (element.textContent = '1d'));
  await clanPage.verifyBannedTime(24, 'hours');
});

test('Profile status uses the status icon rather than an earlier avatar', async ({ page }) => {
  const { ProfilePage } = await import('@/pages/ProfilePage');
  await page.setContent(`<div id="user"><div class="rounded-full"><div class="rounded-full" style="background:white">Avatar</div></div>
    <div data-e2e="icon-profile_status" style="width:12px;height:12px"><div class="bg-red-500" style="width:12px;height:12px"></div></div></div>`);
  await new ProfilePage(page).verifyNewProfileStatusVisibleDueToLocator(
    page.locator('#user'),
    'Do Not Disturb'
  );
});

test('Friends navigation normalizes the configured trailing slash', async ({ page }) => {
  const { FriendPage } = await import('@/pages/FriendPage');
  const url = new URL('/chat/direct/friends', process.env.BASE_URL || 'http://127.0.0.1:4200').href;
  let requests = 0;
  await page.route(url, route => {
    requests++;
    return route.fulfill({ contentType: 'text/html', body: 'Friends' });
  });
  await page.goto(url);
  await new FriendPage(page).gotoFriendsPage();
  expect(requests).toBe(1);
});

test('Activity switch toggles the checkbox through its visible label', async ({ page }) => {
  const { ProfilePage } = await import('@/pages/ProfilePage');
  await page.setContent(`<label data-e2e="user_setting-activity-switch" style="display:block;width:100px;height:30px">
    <input type="checkbox" checked style="position:absolute;width:1px;height:1px;clip:rect(0,0,0,0)"><span>Show My Activity</span></label>`);
  const profilePage = new ProfilePage(page);
  await profilePage.setSettingsSwitch('activity', false);
  expect(await profilePage.isSettingsSwitchEnabled('activity')).toBe(false);
  await profilePage.setSettingsSwitch('activity', true);
  expect(await profilePage.isSettingsSwitchEnabled('activity')).toBe(true);
});

test('Opening an already open Canvas management modal preserves it', async ({ page }) => {
  const { ClanPage } = await import('@/pages/Clan/ClanPage');
  await page.setContent(`<div data-e2e="chat-channel_message-header-button-canvas"><button>Canvas</button></div>
    <div data-e2e="chat-channel_message-header-button-canvas-modal-canvas_management" hidden>Canvases</div>`);
  await page.evaluate(() => {
    document.querySelector('button')!.onclick = () => {
      const modal = document.querySelector<HTMLElement>('[hidden]')!;
      if (modal) modal.hidden = false;
      else document.querySelector<HTMLElement>('[data-e2e$="canvas_management"]')!.hidden = true;
    };
  });
  const clanPage = new ClanPage(page);
  await clanPage.openCanvasManagementModal();
  await clanPage.openCanvasManagementModal();
  await expect(page.getByText('Canvases')).toBeVisible();
});

test('Closing the own short profile does not send Escape to a voice room', async ({ page }) => {
  const { SendTokenModal } = await import('@/pages/Modal/SendTokenModal');
  await page.setContent(`<button data-e2e="footer_profile-avatar">Profile</button><div id="profile" hidden>
    <div data-e2e="short_profile-action-button-status"><li>Balance: 100</li></div></div>`);
  await page.evaluate(() => {
    document.querySelector('button')!.onclick = () => {
      const profile = document.querySelector<HTMLElement>('#profile')!;
      profile.hidden = !profile.hidden;
    };
    document.addEventListener('keydown', () => document.body.setAttribute('data-keydown', 'true'));
  });
  const modal = new SendTokenModal(page);
  await modal.openShortProfileFromFooter();
  await modal.closeShortProfile();
  await expect(page.locator('body')).not.toHaveAttribute('data-keydown');
});

test('Event lookup selects the requested card without including ancestor containers', async ({
  page,
}) => {
  const { ClanPage } = await import('@/pages/Clan/ClanPage');
  const { EventType } = await import('@/types/clan-page.types');
  const card = (
    topic: string
  ) => `<div data-e2e="clan_page-modal-create_event-event_management-item">
    <p data-e2e="clan_page-modal-create_event-review-start_time">Tomorrow</p>
    <p data-e2e="clan_page-modal-create_event-review-type">Clan Event</p>
    <p data-e2e="clan_page-modal-create_event-review-event_topic">${topic}</p>
    <p data-e2e="clan_page-modal-create_event-review-description">Description ${topic}</p>
    <span data-e2e="clan_page-modal-create_event-review-location_name">Location ${topic}</span><button>Interested</button></div>`;
  await page.setContent(`<div>${card('wanted')}${card('another')}</div>`);
  const event = await new ClanPage(page).getLastEventData(EventType.LOCATION, 'wanted');
  expect(event.topic).toBe('wanted');
  expect(event.description).toBe('Description wanted');
});

test('Attachment staging waits for the composer preview rather than old messages', async ({
  page,
}) => {
  await page.setContent(`<div title="sample.png">Old message</div><div id="preview" hidden>
    <button title="Remove Attachment">Remove</button><div title="sample.png">Pending file</div></div>`);
  await page.evaluate(() =>
    setTimeout(() => {
      document.querySelector<HTMLElement>('#preview')!.hidden = false;
    }, 100)
  );
  await new MessageTestHelpers(page).waitForAttachmentPreview('sample.png');
  await expect(page.getByText('Pending file')).toBeVisible();
});

test('Profile saving waits until persistence completes', async ({ page }) => {
  const { ProfilePage } = await import('@/pages/ProfilePage');
  await page.setContent(
    '<button data-e2e="user_setting-profile-user_profile-button-save_changes">Save Changes</button>'
  );
  await page.evaluate(() => {
    document.querySelector('button')!.onclick = () => {
      setTimeout(() => {
        document.body.setAttribute('data-saved', 'true');
        document.querySelector('button')!.remove();
      }, 100);
    };
  });
  await new ProfilePage(page).saveChangesUserProfile();
  await expect(page.locator('body')).toHaveAttribute('data-saved', 'true');
});

test('Avatar upload selects the settings input ahead of a hidden composer input', async ({
  page,
}) => {
  await page.setContent(
    '<input id="preview_img" type="file" hidden><label><div>Change Avatar</div><input id="avatar" type="file" hidden></label>'
  );
  const helper = new FileSizeTestHelpers(page);
  try {
    const file = await helper.createFileWithSize('avatar-input-check', 12 * 1024, 'png');
    await helper.uploadFileDefault(file);
    expect(
      await page.locator('#preview_img').evaluate((input: HTMLInputElement) => input.files!.length)
    ).toBe(0);
    expect(
      await page.locator('#avatar').evaluate((input: HTMLInputElement) => input.files![0].name)
    ).toBe('avatar-input-check.png');
  } finally {
    await helper.cleanupFiles();
  }
});

test('Jump highlight accepts the current semantic class', async ({ page }) => {
  await page.setContent('<div data-e2e="message-item" class="bg-highlight">jump target</div>');
  await new MessageTestHelpers(page).verifyMessageIsHighlighted('jump target');
});

test('Profile status waits for the expected realtime update', async ({ page }) => {
  const { ProfilePage } = await import('@/pages/ProfilePage');
  await page.setContent(
    '<div id="user"><div data-e2e="icon-profile_status" style="width:12px;height:12px"><div class="bg-green-500" style="width:12px;height:12px"></div></div></div>'
  );
  await page.evaluate(() =>
    setTimeout(() => {
      document.querySelector('.bg-green-500')!.className = 'bg-red-500';
    }, 150)
  );
  await new ProfilePage(page).verifyNewProfileStatusVisibleDueToLocator(
    page.locator('#user'),
    'Do Not Disturb'
  );
});

test('An empty status icon represents Invisible after hydration', async ({ page }) => {
  const { ProfilePage } = await import('@/pages/ProfilePage');
  await page.setContent(
    '<div id="user"><div data-e2e="icon-profile_status" style="width:12px;height:12px"></div></div>'
  );
  await new ProfilePage(page).verifyNewProfileStatusVisibleDueToLocator(
    page.locator('#user'),
    'Invisible'
  );
});

test('Jump from the pinned list targets the verified message among multiple pins', async ({
  page,
}) => {
  await page.setContent(`<button data-e2e="chat-channel_message-header-button-pin">Pins</button>
    <div data-e2e="common-pin_message">wanted <button data-e2e="common-pin_message-button-jump" id="wanted">Jump</button></div>
    <div data-e2e="common-pin_message">other <button data-e2e="common-pin_message-button-jump" id="other">Jump</button></div>`);
  await page.evaluate(() => {
    document
      .querySelectorAll('div button')
      .forEach(button =>
        button.addEventListener('click', () => document.body.setAttribute('data-jumped', button.id))
      );
  });
  const helper = new MessageTestHelpers(page);
  await helper.verifyMessagePinnedOnList('wanted');
  await helper.clickJumpToPinMessageFromPinnedMessage();
  await expect(page.locator('body')).toHaveAttribute('data-jumped', 'wanted');
});

for (const alreadyAccepted of [false, true]) {
  test(`Friend setup targets the requested user (already accepted: ${alreadyAccepted})`, async ({
    page,
  }) => {
    const { FriendPage } = await import('@/pages/FriendPage');
    const url = new URL('/chat/direct/friends', process.env.BASE_URL || 'http://127.0.0.1:4200')
      .href;
    await page.route(url, route =>
      route.fulfill({
        contentType: 'text/html',
        body: `
      <button data-e2e="friend_page-tab" id="all">All</button>
      <button data-e2e="friend_page-tab" id="pending">Pending</button>
      <section id="content"></section>
      <template id="friends"><div data-e2e="chat-direct_message-friend_list-all_friend">Target</div></template>
      <template id="requests">
        <div data-e2e="chat-direct_message-friend_list-all_friend">Unrelated<button data-e2e="friend_page-button-accept_friend_request" id="unrelated">Accept</button></div>
        <div data-e2e="chat-direct_message-friend_list-all_friend">Target<button data-e2e="friend_page-button-accept_friend_request" id="target">Accept</button></div>
      </template>`,
      })
    );
    await page.goto(url);
    await page.evaluate(accepted => {
      let isFriend = accepted;
      const content = document.querySelector<HTMLElement>('#content')!;
      document.querySelector<HTMLButtonElement>('#all')!.onclick = () => {
        content.innerHTML = isFriend
          ? document.querySelector<HTMLTemplateElement>('#friends')!.innerHTML
          : '';
      };
      document.querySelector<HTMLButtonElement>('#pending')!.onclick = () => {
        content.innerHTML = isFriend
          ? ''
          : document.querySelector<HTMLTemplateElement>('#requests')!.innerHTML;
        content.querySelector<HTMLButtonElement>('#target')?.addEventListener('click', () => {
          isFriend = true;
          document.body.dataset.accepted = 'Target';
        });
        content.querySelector<HTMLButtonElement>('#unrelated')?.addEventListener('click', () => {
          document.body.dataset.accepted = 'Unrelated';
        });
      };
    }, alreadyAccepted);
    await new FriendPage(page).acceptFriendRequestFromUser('Target');
    if (alreadyAccepted) await expect(page.locator('body')).not.toHaveAttribute('data-accepted');
    else await expect(page.locator('body')).toHaveAttribute('data-accepted', 'Target');
  });
}
