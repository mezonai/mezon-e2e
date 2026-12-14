import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { expect, test } from '@/fixtures/dual.fixture';
import { FriendPage } from '@/pages/FriendPage';
import { MessagePage } from '@/pages/MessagePage';
import { ROUTES } from '@/selectors';
import { AuthHelper } from '@/utils/authHelper';
import { getUsernamesFromEmails, setupDualUsersSequentially } from '@/utils/dualTestHelper';
import { FriendHelper } from '@/utils/friend.helper';
import { MessageTestHelpers } from '@/utils/messageHelpers';
import joinUrlPaths from '@/utils/joinUrlPaths';

const senderCredentials = AccountCredentials.accountKien8;
const receiverCredentials = AccountCredentials.accountKien7;
const [senderUsername, receiverUsername] = getUsernamesFromEmails([
  senderCredentials.email,
  receiverCredentials.email,
]);
const friendsUrl = joinUrlPaths(WEBSITE_CONFIGS.MEZON.baseURL, ROUTES.DIRECT_FRIENDS);

test.describe('Browser notifications - incoming direct messages', () => {
  test.beforeEach(async ({ dual }) => {
    await dual.pageB.addInitScript(() => {
      const windowWithEvents = window as Window & {
        __e2eNotificationEvents?: Array<{ title: string; body?: string }>;
        __e2eWorkerRegistrations?: Array<{ path: string; scope?: string }>;
        __e2eWorkerNotifications?: Array<{ title: string; body?: string }>;
        __e2ePermissionRequests?: number;
      };
      windowWithEvents.__e2eNotificationEvents = [];
      windowWithEvents.__e2eWorkerRegistrations = [];
      windowWithEvents.__e2eWorkerNotifications = [];
      windowWithEvents.__e2ePermissionRequests = 0;

      class StubNotification {
        static permission: NotificationPermission = 'default';
        static async requestPermission() {
          windowWithEvents.__e2ePermissionRequests =
            (windowWithEvents.__e2ePermissionRequests ?? 0) + 1;
          StubNotification.permission = 'granted';
          return 'granted';
        }

        constructor(title: string, options?: NotificationOptions) {
          windowWithEvents.__e2eNotificationEvents?.push({ title, body: options?.body });
        }

        close() {}
      }

      Object.defineProperty(window, 'Notification', {
        configurable: true,
        writable: true,
        value: StubNotification as unknown as typeof Notification,
      });
      Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: {
          getRegistration: async () => undefined,
          register: async (path: string, options: { scope?: string }) => {
            windowWithEvents.__e2eWorkerRegistrations?.push({ path, scope: options.scope });
            return {
              active: { state: 'activated' },
              showNotification: async (
                title: string,
                notificationOptions?: NotificationOptions
              ) => {
                windowWithEvents.__e2eNotificationEvents?.push({
                  title,
                  body: notificationOptions?.body,
                });
                windowWithEvents.__e2eWorkerNotifications?.push({
                  title,
                  body: notificationOptions?.body,
                });
              },
            } as unknown as ServiceWorkerRegistration;
          },
        } as unknown as ServiceWorkerContainer,
      });
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
    });

    await setupDualUsersSequentially(dual, senderCredentials, receiverCredentials, friendsUrl);
  });

  test.afterEach(async ({ dual }) => {
    await dual.parallel({
      A: async page => {
        await AuthHelper.logout(page);
      },
      B: async page => {
        await AuthHelper.logout(page);
      },
    });
  });

  test('a new DM message creates a browser Notification for the inactive receiver', async ({
    dual,
  }) => {
    const { pageA, pageB } = dual;
    const senderFriends = new FriendPage(pageA);
    const receiverFriends = new FriendPage(pageB);
    await FriendHelper.ensureMutualFriends(
      senderFriends,
      receiverFriends,
      senderUsername,
      receiverUsername
    );

    const messagePage = new MessagePage(pageA);
    const messageHelpers = new MessageTestHelpers(pageA);
    await messagePage.openSearchModalbyPressCtrlK();
    await messageHelpers.openDMByNameOnsearchModal(receiverUsername);

    const marker = `BrowserNotification_${Date.now().toString(36)}`;
    await messageHelpers.sendTextMessage(marker);

    await expect
      .poll(
        () =>
          pageB.evaluate(() => {
            const windowWithEvents = window as Window & {
              __e2eNotificationEvents?: Array<{ title: string; body?: string }>;
            };
            return windowWithEvents.__e2eNotificationEvents?.length ?? 0;
          }),
        { timeout: 15000 }
      )
      .toBeGreaterThan(0);
    await expect
      .poll(
        () =>
          pageB.evaluate(markerText => {
            const windowWithEvents = window as Window & {
              __e2eNotificationEvents?: Array<{ title: string; body?: string }>;
            };
            return windowWithEvents.__e2eNotificationEvents?.some(event =>
              `${event.title} ${event.body ?? ''}`.includes(markerText)
            );
          }, marker),
        { timeout: 15000 }
      )
      .toBe(true);

    await expect
      .poll(() =>
        pageB.evaluate(() => {
          const testWindow = window as Window & { __e2ePermissionRequests?: number };
          return testWindow.__e2ePermissionRequests ?? 0;
        })
      )
      .toBeGreaterThan(0);

    await expect
      .poll(() =>
        pageB.evaluate(markerText => {
          const testWindow = window as Window & {
            __e2eWorkerRegistrations?: Array<{ path: string; scope?: string }>;
            __e2eWorkerNotifications?: Array<{ title: string; body?: string }>;
          };
          return (
            testWindow.__e2eWorkerRegistrations?.some(
              registration =>
                registration.path === '/chat/notification-sw.js' && registration.scope === '/chat/'
            ) === true &&
            testWindow.__e2eWorkerNotifications?.some(event =>
              (event.body ?? '').includes(markerText)
            ) === true
          );
        }, marker)
      )
      .toBe(true);
  });
});
