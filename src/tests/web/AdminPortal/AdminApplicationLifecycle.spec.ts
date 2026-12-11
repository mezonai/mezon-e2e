import { AccountCredentials, WEBSITE_CONFIGS } from '@/config/environment';
import { AuthHelper } from '@/utils/authHelper';
import { expect, test } from '@playwright/test';

test.describe('Admin portal - application lifecycle', () => {
  const credentials = AccountCredentials.accountKien9;
  const applicationsUrl = new URL(
    '/developers/applications',
    WEBSITE_CONFIGS.MEZON.baseURL
  ).toString();

  test.beforeEach(async ({ page }) => {
    const auth = await AuthHelper.setupAuthWithEmailPassword(page, credentials);
    await AuthHelper.prepareBeforeTest(page, applicationsUrl, auth);
  });

  test.afterEach(async ({ page }) => {
    await AuthHelper.logout(page);
  });

  test('create an application and delete it after confirming its name', async ({ page }) => {
    const appName = `E2E lifecycle ${Date.now().toString(36)}`;

    await page.goto(applicationsUrl, { waitUntil: 'domcontentloaded' });
    await page.getByText(/New Application or Bot/i).click();

    const form = page.locator('form').last();
    await expect(form).toBeVisible({ timeout: 10000 });
    await form.locator('input[name="name"]').fill(appName);
    await form.locator('input[name="url"]').fill('https://example.com/e2e');
    await form.locator('input[type="checkbox"]').check();
    await form.getByRole('button', { name: /^Create$/i }).click();

    await expect(page).toHaveURL(/\/developers\/applications\/[^/]+\/information/);
    await expect(page.getByText(appName, { exact: true }).first()).toBeVisible({ timeout: 15000 });

    const applicationId = page.url().match(/\/developers\/applications\/([^/]+)\/information/)?.[1];
    expect(applicationId).toBeTruthy();
    await page.goto(
      new URL(
        `/developers/applications/${applicationId}/oauth2`,
        WEBSITE_CONFIGS.MEZON.baseURL
      ).toString(),
      { waitUntil: 'domcontentloaded' }
    );
    await expect(page.getByText(/OAuth2 URL Generator/i)).toBeVisible({ timeout: 10000 });
    const scopeCheckboxes = page.locator('input[type="checkbox"]');
    const firstScope = scopeCheckboxes.first();
    await expect(firstScope).toBeVisible({ timeout: 10000 });
    const wasChecked = await firstScope.isChecked();
    if (wasChecked) await firstScope.uncheck();
    else await firstScope.check();
    const saveChanges = page.getByRole('button', { name: /Save Changes/i });
    await expect(saveChanges).toBeVisible({ timeout: 5000 });
    await saveChanges.click();
    await expect(saveChanges).toBeHidden({ timeout: 10000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    if (wasChecked) await expect(firstScope).not.toBeChecked();
    else await expect(firstScope).toBeChecked();

    await page.goto(
      new URL(
        `/developers/applications/${applicationId}/installation`,
        WEBSITE_CONFIGS.MEZON.baseURL
      ).toString(),
      { waitUntil: 'domcontentloaded' }
    );
    await expect(page.getByText(/Install Link/i)).toBeVisible({ timeout: 10000 });
    const installLinkInput = page.locator('input[readonly]').first();
    await expect(installLinkInput).toHaveValue(
      new RegExp(`/developers/app/install/${applicationId}$`)
    );
    await page.goto(
      new URL(`/developers/app/install/${applicationId}`, WEBSITE_CONFIGS.MEZON.baseURL).toString(),
      { waitUntil: 'domcontentloaded' }
    );
    await expect(page.getByText(appName, { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/^Add to clan$/i)).toBeVisible({ timeout: 10000 });

    await page.goto(
      new URL(
        `/developers/applications/${applicationId}/information`,
        WEBSITE_CONFIGS.MEZON.baseURL
      ).toString(),
      { waitUntil: 'domcontentloaded' }
    );
    await page.getByText(/Delete Application/i).click();
    const deleteForm = page.locator('form').last();
    const confirmDelete = deleteForm.getByRole('button', { name: /^Delete App$/i });
    await expect(confirmDelete).toBeDisabled();
    await deleteForm.locator('input').fill(appName);
    await expect(confirmDelete).toBeEnabled();
    await confirmDelete.click();

    await expect(page).toHaveURL(/\/developers\/applications\/?$/);
    await expect(page.getByText(appName, { exact: true })).toHaveCount(0, { timeout: 15000 });
  });

  test('transcript call detail route renders its load or not-found state', async ({ page }) => {
    const callId = `e2e-missing-${Date.now().toString(36)}`;
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.route(`**/dashboard/rooms/${callId}/statistics`, route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { statistics: null } }),
      })
    );
    await page.route(`**/dashboard/room/${callId}/summary`, route =>
      route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({}) })
    );
    await page.route(`**/dashboard/rooms/${callId}/participants`, route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { participants: [] } }),
      })
    );

    await page.goto(
      new URL(`/developers/transcript-calls/${callId}`, WEBSITE_CONFIGS.MEZON.baseURL).toString(),
      { waitUntil: 'domcontentloaded' }
    );

    await expect(page).toHaveURL(new RegExp(`/developers/transcript-calls/${callId}$`));
    await expect(page.getByText(/not found/i).first()).toBeVisible({ timeout: 15000 });
    expect(pageErrors).toEqual([]);
  });

  test('transcript call detail renders overview, participants, transcript, and summary data', async ({
    page,
  }) => {
    const callId = `e2e-call-${Date.now().toString(36)}`;
    await page.route(`**/dashboard/rooms/${callId}/statistics`, route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            statistics: {
              room_id: callId,
              room_name: 'E2E transcript room',
              channel_name: 'E2E voice channel',
              status: 'completed',
              total_tracks: 2,
              completed_tracks: 2,
              total_duration_sec: 180,
              total_segments: 2,
              created_at: '2026-01-10T10:00:00Z',
              finalized_at: '2026-01-10T10:03:00Z',
            },
          },
        }),
      })
    );
    await page.route(`**/dashboard/room/${callId}/summary`, route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            room_id: callId,
            room_name: 'E2E transcript room',
            participants: ['participant-e2e'],
            summary_data: {
              summary: 'E2E call summary marker',
              action_items: [
                { participant_id: 'participant-e2e', items: ['Review the test call'] },
              ],
            },
            messages: [
              {
                participant_id: 'participant-e2e',
                timestamp: '2026-01-10T10:01:00Z',
                content: 'E2E transcript message marker',
              },
            ],
          },
        }),
      })
    );
    await page.route(`**/dashboard/rooms/${callId}/participants`, route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            status: 'success',
            participants: [
              {
                participant_identity: 'participant-e2e',
                user_name: 'e2e-user',
                display_name: 'E2E Participant',
                tracks: [],
              },
            ],
          },
        }),
      })
    );

    await page.goto(
      new URL(`/developers/transcript-calls/${callId}`, WEBSITE_CONFIGS.MEZON.baseURL).toString(),
      { waitUntil: 'domcontentloaded' }
    );
    await expect(page.getByText(callId, { exact: true })).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: /Participants/i }).click();
    await expect(page.getByText('E2E Participant')).toBeVisible();
    await page.getByRole('button', { name: /Full Transcript/i }).click();
    await expect(page.getByText('E2E transcript message marker')).toBeVisible();
    await page.getByRole('button', { name: /^Summary$/i }).click();
    await expect(page.getByText('E2E call summary marker')).toBeVisible();
    await expect(page.getByText('Review the test call')).toBeVisible();
  });

  test('dashboard opens a clan detail report and returns to the usage overview', async ({
    page,
  }) => {
    await page.route('**/dashboard/all-clans/metrics?*', route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            labels: ['2026-01-10'],
            active_users: ['1'],
            active_channels: ['1'],
            total_messages: ['5'],
          },
        }),
      })
    );
    await page.route('**/dashboard/list-all-clans/metrics?*', route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            clans: [
              {
                clan_id: 'e2e-clan-report',
                clan_name: 'E2E Report Clan',
                total_active_users: 1,
                total_active_channels: 1,
                total_messages: 5,
              },
            ],
            total: {
              total_active_users: 1,
              total_active_channels: 1,
              total_messages: 5,
            },
            pagination: { total: 1, totalPages: 1, page: 1 },
          },
        }),
      })
    );
    await page.route('**/dashboard/e2e-clan-report/metrics?*', route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            labels: ['2026-01-10'],
            active_users: ['3'],
            active_channels: ['1'],
            total_messages: ['12'],
          },
        }),
      })
    );
    await page.route('**/dashboard/e2e-clan-report/channels?*', route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            channels: [
              {
                channel_id: 'e2e-report-channel',
                channel_name: 'E2E report channel',
                total_users: 3,
                total_messages: 12,
              },
            ],
            total: {
              total_active_users: 3,
              total_active_channels: 1,
              total_messages: 12,
            },
            pagination: { page: 1, limit: 10, total: 1, total_pages: 1 },
          },
        }),
      })
    );
    await page.route('**/dashboard/e2e-clan-report/users?*', route =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            users: [{ user_name: 'E2E report user', total_messages: 7 }],
            pagination: { page: 1, limit: 10, total: 1, total_pages: 1 },
          },
        }),
      })
    );
    const dashboardUrl = new URL('/developers/dashboard', WEBSITE_CONFIGS.MEZON.baseURL).toString();
    await page.goto(dashboardUrl, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Clan Usage Statistics Report/i })).toBeVisible({
      timeout: 15000,
    });

    const clanLink = page.getByRole('button', { name: 'E2E Report Clan', exact: true });
    await expect(clanLink).toBeVisible({ timeout: 15000 });
    await clanLink.click();
    await expect(page.getByRole('button', { name: /Back to overview/i })).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText('E2E report channel', { exact: true })).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText('E2E report user', { exact: true })).toBeVisible({
      timeout: 10000,
    });
    await page.getByRole('button', { name: /Back to overview/i }).click();
    await expect(
      page.getByRole('heading', { name: /Clan Usage Statistics Report/i })
    ).toBeVisible();
  });
});
