import { expect, test, type Page } from './fixtures';
import { fakeExplore } from './discovery';
import { fakeReels } from './reels';
import { sections } from './sections';
import { openAsking, openAsleep, sleepingServer, wakingText, type Sleep } from './sleeping-server';

test.describe.configure({ mode: 'parallel' });

const emptyReels = 'Short videos will appear here.';
const emptyExplore = 'New posts from public accounts will appear here.';
const loadError = "Couldn't load. Check your connection and try again.";
const seconds = 1000;

const content = (page: Page) => page.getByRole('main');
const waking = (page: Page) => content(page).getByText(wakingText, { exact: true });
const placeholder = (page: Page) => content(page).getByRole('status', { name: 'Loading' });
const failed = (page: Page) => content(page).getByText(loadError);
const openSearch = (page: Page) => page.getByRole('navigation').getByRole('link', { name: 'Search' }).click();

// lets a test move the time of the page forward
test.beforeEach(async ({ page }) => {
  await page.clock.install();
  // an empty answer, once the server is awake
  await fakeReels(page);
});

const mark = (page: Page) => page.evaluate(() => void Object.assign(window, { notReloaded: true }));
const notReloaded = (page: Page) => page.evaluate(() => 'notReloaded' in window);

test('[003-AC10] every section asks the server as soon as it opens', async ({ page }) => {
  const server = await sleepingServer(page);

  for (const { path } of sections) {
    const before = server.count('GET /api/account');
    await page.goto(path);
    await expect.poll(() => server.count('GET /api/account')).toBeGreaterThan(before);
  }
});

for (const [name, sleep] of [
  ['is silent', 'silence'],
  ['cannot be reached', 'refusal'],
  ['is replaced by a page of the hosting', 'page'],
] as [string, Sleep][]) {
  test(`[003-AC11] when the server ${name}, a section says that it is waking up, and the menu works`, async ({ page }) => {
    await openAsleep(page, '/reels', { sleep });
    await expect(placeholder(page)).toBeVisible();
    await expect(waking(page)).toBeHidden();

    await page.clock.fastForward(5 * seconds);

    await expect(waking(page)).toBeVisible();
    await expect(placeholder(page)).toBeHidden();
    await openSearch(page);
    await expect(page).toHaveURL('/search');
    await expect(waking(page)).toBeVisible();
  });

  test(`[003-AC13] when the server ${name} and then answers, the section appears without a reload`, async ({ page }) => {
    const server = await openAsleep(page, '/reels', { sleep });
    await page.clock.fastForward(5 * seconds);
    await expect(waking(page)).toBeVisible();
    await mark(page);

    await server.wake();

    await expect(content(page).getByText(emptyReels)).toBeVisible();
    await expect(waking(page)).toBeHidden();
    expect(await notReloaded(page)).toBe(true);
  });
}

test('[003-AC13] an error of the server that woke up is shown', async ({ page }) => {
  await page.route('**/api/reels*', (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable' } }));
  const server = await openAsleep(page, '/reels');
  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();

  await server.wake();

  await expect(failed(page)).toBeVisible();
  await expect(waking(page)).toBeHidden();
});

test('[003-AC13] a session that ended leads to login after the server woke up', async ({ page, context }) => {
  // the real server has to answer that the session ended
  await page.unroute('**/api/reels*');
  const server = await openAsleep(page, '/reels', { sleep: 'refusal' });
  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();
  await context.clearCookies();

  await server.wake();

  await expect(page).toHaveURL('/login?next=%2Freels');
});

for (const sleep of ['silence', 'refusal'] as const) {
  test(`[003-AC14] after 90 seconds (${sleep}) a section shows the error and «Try again»`, async ({ page }) => {
    await openAsleep(page, '/reels', { sleep });
    await page.clock.fastForward(5 * seconds);
    await expect(waking(page)).toBeVisible();

    await page.clock.fastForward(75 * seconds);
    // time for a mistake to show itself
    await page.waitForTimeout(500);
    await expect(waking(page)).toBeVisible();

    await page.clock.fastForward(10 * seconds);
    await expect(failed(page)).toBeVisible();
    await expect(content(page).getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(waking(page)).toBeHidden();
  });
}

test('[003-AC14] a section opened during the wait has its own 90 seconds', async ({ page }) => {
  await openAsleep(page, '/reels', { sleep: 'refusal' });
  await expect(placeholder(page)).toBeVisible();
  await page.clock.fastForward(60 * seconds);
  await openSearch(page);
  await expect(page).toHaveURL('/search');
  // the address changes before the section is on the screen, and its time starts there
  await expect(content(page).getByRole('searchbox')).toBeVisible();

  await page.clock.fastForward(60 * seconds);
  await page.waitForTimeout(500);
  await expect(waking(page)).toBeVisible();

  await page.clock.fastForward(30 * seconds);
  await expect(failed(page)).toBeVisible();
});

test('[003-AC15] «Try again» starts the wait anew', async ({ page }) => {
  const server = await openAsleep(page, '/reels');
  await expect(placeholder(page)).toBeVisible();
  await page.clock.fastForward(90 * seconds);
  await expect(failed(page)).toBeVisible();

  await content(page).getByRole('button', { name: 'Try again' }).click();

  await expect(placeholder(page)).toBeVisible();
  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();
  await page.clock.fastForward(75 * seconds);
  await page.waitForTimeout(500);
  await expect(waking(page)).toBeVisible();
  await server.wake();
  await page.clock.fastForward(5 * seconds);
  await expect(content(page).getByText(emptyReels)).toBeVisible();
});

test('[003-AC20] [003-AC41] without internet «No internet» is said, and the section loads by itself when it returns', async ({ page, context }) => {
  // an answer without posts, once the server is awake
  await fakeExplore(page, 0);
  const server = await openAsleep(page, '/search');
  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();

  await context.setOffline(true);

  await expect(page.getByRole('alert').filter({ hasText: 'No internet connection' })).toBeVisible();
  await expect(waking(page)).toBeHidden();
  await page.clock.fastForward(10 * seconds);
  await page.waitForTimeout(500);
  await expect(waking(page)).toBeHidden();

  await server.wake();
  await context.setOffline(false);

  await expect(content(page).getByText(emptyExplore)).toBeVisible();
});

for (const [status, code] of [[503, 'service_unavailable'], [500, 'server_error']] as const) {
  test(`[003-AC21] an error of the server itself (${status}) is shown at once`, async ({ page }) => {
    await page.route('**/api/account', (route) => route.fulfill({ status, json: { code } }));

    await openAsking(page, '/notifications');

    await expect(failed(page)).toBeVisible();
    await page.clock.fastForward(6 * seconds);
    await expect(waking(page)).toBeHidden();
  });
}

test('[003-AC22] a person stays logged in while the server is waking up', async ({ page }) => {
  // the site whose check of the session gets no answer; the requests of the page get none either
  const cutOff = 'http://localhost:3101';
  await sleepingServer(page);
  await openAsking(page, `${cutOff}/notifications`);
  // the opening screen stays, and says it too
  await expect(page.locator('.splash')).toBeVisible();

  await page.clock.fastForward(5 * seconds);

  await expect(page.getByText(wakingText, { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(page).toHaveURL(`${cutOff}/notifications`);
  await expect(page.getByRole('navigation').first().getByRole('link', { name: 'Search' })).toBeVisible();
});
