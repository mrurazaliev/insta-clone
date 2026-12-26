import type { Route } from '@playwright/test';
import { expect, test, webUrl, type Page } from './fixtures';
import { fakeFeed } from './posts';
import { sleepingServer, wakingText } from './sleeping-server';
import { bars, expectOpen, fakeStories, hasRing, inViewer, openFromRow, own, publishStory, savedStories, viewer } from './stories';

const seconds = 1000;
const notDeleted = "Couldn't delete. Try again.";
const connectionLost = "Connection lost. Try again when you're back online.";

const options = (page: Page) => inViewer(page, 'Story options');
const question = (page: Page) => page.getByRole('alertdialog', { name: "Delete story? You can't undo this." });
const press = (page: Page, name: 'Delete' | 'Cancel') => question(page).getByRole('button', { name, exact: true }).click();
const alert = (page: Page) => question(page).getByRole('alert');
const menuItem = (page: Page) => page.getByRole('menuitem');
// how much of the open bar is filled; under the menu and the question the viewer is hidden from `getByRole`
const filled = (page: Page) =>
  page.locator('[data-bar]').first().evaluate((bar) => bar.firstElementChild!.getBoundingClientRect().width / bar.getBoundingClientRect().width);

// Publishes this many own Stories and opens the oldest one.
async function openOwn(page: Page, count: number) {
  await fakeFeed(page, []);
  const stories = [];
  for (let i = 0; i < count; i++) stories.push(await publishStory(page.request));
  await page.goto('/');
  await own(page).click();
  await expect.poll(() => bars(page)).toHaveLength(count);
  return stories.map(({ id }) => id);
}

async function ask(page: Page) {
  await options(page).click();
  await menuItem(page).click();
  await question(page).waitFor();
}

// The viewer cannot be found under the question either, so first the question has to go.
async function expectClosed(page: Page) {
  await expect(question(page)).toHaveCount(0);
  await expect(viewer(page)).toHaveCount(0);
}

const savedIds = async (page: Page, username: string) => (await savedStories(page.request, username)).map(({ id }) => id);

test('[010-AC90] «…» with «Delete» stands on one\'s own Story', async ({ page }) => {
  await openOwn(page, 1);
  await options(page).click();
  await expect(menuItem(page)).toHaveText(['Delete']);
});

test('[010-AC90] there is no «…» on the Story of another person', async ({ page }) => {
  await fakeStories(page, { boris: 1 });
  await openFromRow(page, 'boris');
  await expect(inViewer(page, 'Pause')).toBeVisible();
  await expect(options(page)).toHaveCount(0);
});

// Opens the first of two own Stories while its link is still on the way. `vanish` answers that it is not there any more.
async function openVanishing(page: Page) {
  const server = await fakeStories(page, { me: 2 }, 'me');
  const held: Route[] = [];
  await page.route('**/api/stories/me-1/links', (route) => void held.push(route));
  await page.route('**/api/account', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), username: 'me' } });
  });
  await page.goto('/');
  await own(page).click();
  await expect.poll(() => held.length).toBe(1);
  const vanish = async () => {
    server.gone.push('me-1');
    await held[0]!.fulfill({ status: 404, json: { code: 'not_found' } });
  };
  return vanish;
}

test('[010-AC91] a Story that vanishes under the question takes the question with it: the next one is not deleted', async ({ page }) => {
  const deleted: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'DELETE') deleted.push(request.url());
  });
  const vanish = await openVanishing(page);
  await ask(page);

  await vanish();

  await expect(question(page)).toHaveCount(0);
  await expectOpen(page, 'me-2');
  expect(deleted).toEqual([]);
  // it does not stand still for a question that is gone
  await expect.poll(() => filled(page)).toBeGreaterThan(0.05);
});

test('[010-AC80] a Story that vanishes under its comments closes them: a comment does not go to the next one', async ({ page }) => {
  await page.route('**/api/stories/*/comments*', (route) => route.fulfill({ json: { comments: [], count: 0, next: null } }));
  const vanish = await openVanishing(page);
  await inViewer(page, 'Comments: 0').click();
  const comments = page.getByRole('dialog', { name: 'Comments: 0' });
  await comments.getByRole('textbox').fill('about the first one');

  await vanish();

  await expect(comments).toHaveCount(0);
  await expectOpen(page, 'me-2');
});

test('[010-AC53] the bar stands still while the menu or the question is open', async ({ page }) => {
  await openOwn(page, 2);
  const still = async () => {
    const before = await filled(page);
    await page.waitForTimeout(700);
    expect(await filled(page)).toBeCloseTo(before, 2);
  };
  await options(page).click();
  await menuItem(page).waitFor();
  await still();
  await menuItem(page).click();
  await question(page).waitFor();
  await still();
  // the arrows belong to the question now
  await page.keyboard.press('ArrowRight');
  await still();

  const stopped = await filled(page);
  await press(page, 'Cancel');
  await expect.poll(() => filled(page)).toBeGreaterThan(stopped + 0.02);
});

test('[010-AC91] «Cancel» and Escape delete nothing', async ({ page, account }) => {
  const ids = await openOwn(page, 1);
  const sent: string[] = [];
  page.on('request', (request) => request.method() === 'DELETE' && sent.push(request.url()));
  for (const leave of [() => press(page, 'Cancel'), () => page.keyboard.press('Escape')]) {
    await ask(page);
    await leave();
    await expect(question(page)).toHaveCount(0);
    await expect(options(page)).toBeFocused();
  }
  expect(sent).toEqual([]);
  expect(await savedIds(page, account!.username)).toEqual(ids);
});

test('[010-AC91] after deleting comes the next own Story, after the last one the viewer closes', async ({ page, account }) => {
  const [, second] = await openOwn(page, 2);
  await ask(page);
  await press(page, 'Delete');
  await expect(question(page)).toHaveCount(0);
  await expect.poll(() => bars(page)).toHaveLength(1);
  expect(await savedIds(page, account!.username)).toEqual([second]);

  await ask(page);
  await press(page, 'Delete');
  await expectClosed(page);
  expect(await savedIds(page, account!.username)).toEqual([]);
  // nothing is left behind «Your story»
  await expect.poll(() => hasRing(own(page))).toBe(false);
});

test('[010-AC91] the newest one is deleted: the viewer closes, the earlier ones and the ring stay', async ({ page, account }) => {
  const [first] = await openOwn(page, 2);
  await inViewer(page, 'Next').click();
  await ask(page);
  await press(page, 'Delete');
  await expectClosed(page);
  await expect.poll(() => hasRing(own(page))).toBe(true);
  expect(await savedIds(page, account!.username)).toEqual([first]);
});

test('[010-AC93] a failure of the server and no internet: the Story stays, it can be tried again', async ({ page, context }) => {
  const [id] = await openOwn(page, 1);
  const fail = (route: Route) => route.fulfill({ status: 500, json: { code: 'server_error' } });
  await page.route(`**/api/stories/${id}`, fail);
  await ask(page);
  await press(page, 'Delete');
  await expect(alert(page)).toHaveText(notDeleted);
  await page.unroute(`**/api/stories/${id}`, fail);

  await context.setOffline(true);
  await press(page, 'Delete');
  await expect(alert(page)).toHaveText(connectionLost);
  await context.setOffline(false);
  await press(page, 'Delete');
  await expectClosed(page);
});

test('[010-AC56] [010-AC91] «Back» while the Story is being deleted closes the viewer, and it is deleted', async ({ page, account }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const [id] = await openOwn(page, 1);
  const held: Route[] = [];
  await page.route(`**/api/stories/${id}`, (route) => void held.push(route));
  await ask(page);
  await press(page, 'Delete');
  await expect.poll(() => held.length).toBe(1);

  await page.evaluate(() => history.back());
  await expectClosed(page);
  await expect(page).toHaveURL('/');
  await expect(own(page)).toBeVisible();

  await held[0]!.fallback();
  await expect.poll(() => savedIds(page, account!.username)).toEqual([]);
  await expect.poll(() => hasRing(own(page))).toBe(false);
  expect(errors).toEqual([]);
});

for (const [ac, how, status] of [
  ['010-AC93', 'was already deleted in another tab', 204],
  ['010-AC94', 'ended while the question was open', 404],
] as const) {
  test(`[${ac}] a Story that ${how} goes without an error`, async ({ page }) => {
    const [id] = await openOwn(page, 1);
    await ask(page);
    if (status === 204) await page.request.delete(`${webUrl}/api/stories/${id}`);
    else await page.route(`**/api/stories/${id}`, (route) => route.fulfill({ status, json: { code: 'not_found' } }));
    await press(page, 'Delete');
    await expectClosed(page);
    await expect.poll(() => hasRing(own(page))).toBe(false);
  });
}

for (const wakes of [true, false]) {
  test(wakes ? '[010-AC37] a sleeping server: the message after 5 seconds, then deleted once' : '[010-AC38] after 90 seconds it is an error, and nothing is deleted later', async ({ page, account }) => {
    await page.clock.install();
    const [id] = await openOwn(page, 1);
    await ask(page);
    const server = await sleepingServer(page);
    await page.clock.fastForward(16 * 60 * seconds);
    await press(page, 'Delete');
    await expect.poll(() => server.count('GET /api/health')).toBe(1);
    await page.clock.fastForward((wakes ? 5 : 91) * seconds);
    if (wakes) await expect(question(page).getByText(wakingText)).toBeVisible();
    else await expect(alert(page)).toHaveText(notDeleted);
    expect(server.count(`DELETE /api/stories/${id}`)).toBe(0);

    await server.wake();
    if (wakes) await expectClosed(page);
    else await page.waitForTimeout(500);
    expect(server.count(`DELETE /api/stories/${id}`)).toBe(wakes ? 1 : 0);
    expect(await savedIds(page, account!.username)).toEqual(wakes ? [] : [id]);
  });
}
