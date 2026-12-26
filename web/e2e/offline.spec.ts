import { expect, test, type BrowserContext, type Page } from './fixtures';
import { openAsking } from './sleeping-server';

const message = 'No internet connection';
const emptyNotifications = 'Likes, comments and new followers will appear here.';
const emptySearch = 'People you find will appear here.';
const loadError = "Couldn't load.";

const content = (page: Page) => page.getByRole('main');
const banner = (page: Page) => page.getByRole('alert').filter({ hasText: message });

// The request of the sections is answered by the test, so the test also has to cut it when offline.
async function fakeServer(page: Page, context: BrowserContext) {
  const server = { online: true, up: true, requests: 0 };

  await page.route('**/api/account', async (route) => {
    server.requests += 1;
    if (!server.online || !server.up) return route.abort('internetdisconnected');
    await route.fulfill({ status: 200, json: { username: 'anna', locale: 'en', theme: 'device' } });
  });

  const setOnline = async (online: boolean) => {
    server.online = online;
    await context.setOffline(!online);
  };

  return { server, setOnline };
}

test('[001-AC22] without internet a message appears and the screen stays', async ({ page, context }) => {
  const { setOnline } = await fakeServer(page, context);
  await page.goto('/notifications');
  await expect(content(page).getByText(emptyNotifications)).toBeVisible();
  // let the menu fetch its sections in advance
  await page.waitForLoadState('networkidle');

  await setOnline(false);

  await expect(banner(page)).toBeVisible();
  await expect(banner(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(content(page).getByText(emptyNotifications)).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Search' }).click();
  await expect(content(page).getByText(emptySearch)).toBeVisible();
  await expect(banner(page)).toBeVisible();
});

test('[001-AC23] «Try again» asks for the data again and keeps what is shown', async ({ page, context }) => {
  const { server, setOnline } = await fakeServer(page, context);
  await page.goto('/notifications');
  await expect(content(page).getByText(emptyNotifications)).toBeVisible();
  await setOnline(false);
  const before = server.requests;

  await banner(page).getByRole('button', { name: 'Try again' }).click();

  await expect.poll(() => server.requests).toBeGreaterThan(before);
  await expect(content(page).getByText(emptyNotifications)).toBeVisible();
  await expect(banner(page)).toBeVisible();
});

test('[001-AC24] the message goes away when the internet returns', async ({ page, context }) => {
  const { setOnline } = await fakeServer(page, context);
  await page.goto('/notifications');
  await setOnline(false);
  await expect(banner(page)).toBeVisible();

  await setOnline(true);

  await expect(banner(page)).toBeHidden();
});

test('[001-AC25] a section that failed loads by itself when the internet returns', async ({ page, context }) => {
  const { server, setOnline } = await fakeServer(page, context);
  server.up = false;
  await page.clock.install();
  await openAsking(page, '/notifications');
  // the server may be asleep, so the section waits for it (003-AC14)
  await page.clock.fastForward(90_000);
  await expect(content(page).getByText(loadError)).toBeVisible();
  await setOnline(false);

  server.up = true;
  await setOnline(true);

  await expect(content(page).getByText(emptyNotifications)).toBeVisible();
});

test('[005-AC77] a change that is being sent when the internet disappears ends at once and is not sent again', async ({ page, context }) => {
  let sent = 0;
  await page.route('**/api/account', async (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    // left without an answer
    sent += 1;
  });
  await page.goto('/notifications');
  await expect(content(page).getByRole('link')).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect.poll(() => sent).toBe(1);

  await context.setOffline(true);

  await expect(page.getByRole('alert').filter({ hasText: 'Connection lost' })).toBeVisible({ timeout: 3_000 });
  await context.setOffline(false);
  await page.waitForTimeout(1_000);
  expect(sent).toBe(1);
});
