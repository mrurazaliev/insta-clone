import type { Route } from '@playwright/test';
import { expect, test, webUrl, type Page } from './fixtures';
import { choose, countChanges, deleteQuestion, emptyFeed, openOwn, options, places, posts } from './own-post';
import { fakeFeed, madeUpPosts, publish } from './posts';

const notDeleted = "Couldn't delete. Try again.";
const connectionLost = "Connection lost. Try again when you're back online.";
const alert = (page: Page) => deleteQuestion(page).getByRole('alert');
const press = (page: Page, name: 'Delete' | 'Cancel') => deleteQuestion(page).getByRole('button', { name, exact: true }).click();

const ways = [
  ['«Cancel»', (page: Page) => press(page, 'Cancel')],
  ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ['«Back»', (page: Page) => page.evaluate(() => history.back())],
] as const;

test('[005-AC60] nothing is deleted without a yes', async ({ page, account }) => {
  const { id } = await openOwn(page, account!.username, 'page');
  const sent = countChanges(page, id);

  for (const [, leave] of ways) {
    await choose(page, 'Delete');
    await expect(deleteQuestion(page)).toBeVisible();
    await leave(page);
    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(page).toHaveURL(`/p/${id}`);
    await expect(options(page)).toBeFocused();
  }

  expect(sent).toEqual([]);
  await page.reload();
  await expect(posts(page)).toBeVisible();
});

test('[005-AC61] a deleted post leaves the feed without a reload', async ({ page, account }) => {
  await publish(page.request, { caption: 'stays' });
  const { id } = await openOwn(page, account!.username);
  await expect(posts(page)).toHaveCount(2);
  await page.evaluate(() => Object.assign(window, { sameTab: true }));

  await options(page).first().click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await press(page, 'Delete');

  await expect(deleteQuestion(page)).toHaveCount(0);
  await expect(posts(page)).toHaveCount(1);
  await expect(posts(page)).toContainText('stays');
  await expect(page.getByRole('main')).toBeFocused();
  expect(await page.evaluate(() => 'sameTab' in window)).toBe(true);
  expect((await page.request.get(`${webUrl}/api/posts/${id}`)).status()).toBe(404);
});

test('[005-AC61] from its own page the person gets to Home', async ({ page, account }) => {
  await page.goto('/explore');
  await openOwn(page, account!.username, 'page');
  await choose(page, 'Delete');
  await press(page, 'Delete');

  await expect(page).toHaveURL('/');
  await expect(emptyFeed(page)).toBeVisible();
  await expect(posts(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
  // not to a page that no longer exists
  await page.goBack();
  await expect(page).toHaveURL('/explore');
});

test('[005-AC61] when the shown posts are over, the next part comes', async ({ page }) => {
  const feed = await fakeFeed(page, madeUpPosts(11).map((post) => ({ ...post, own: true })));
  await page.route('**/api/posts/*', async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1);
    feed.posts = feed.posts.filter((post) => post.id !== id);
    await route.fulfill({ status: 204 });
  });
  // the next part is slow: the feed must not look empty meanwhile
  let send = () => {};
  const held = new Promise<void>((resolve) => (send = resolve));
  await page.route('**/api/feed?after=*', async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto('/');
  await expect(posts(page)).toHaveCount(10);

  for (let left = 9; left >= 0; left--) {
    await options(page).first().click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await press(page, 'Delete');
    await expect(posts(page)).toHaveCount(left);
  }
  await expect(page.getByText('Share the first one')).toHaveCount(0);

  send();
  await expect(posts(page)).toHaveCount(1);
});

test('[005-AC63] a failure of the server and silence: the post stays', async ({ page, account }) => {
  await page.clock.install();
  const { id } = await openOwn(page, account!.username);
  let answer: (route: Route) => unknown = (route) => route.fulfill({ status: 500, json: { code: 'server_error' } });
  await page.route(`**/api/posts/${id}`, (route) => answer(route));
  await choose(page, 'Delete');

  await press(page, 'Delete');
  await expect(alert(page)).toHaveText(notDeleted);
  answer = (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable' } });
  await press(page, 'Delete');
  await expect(alert(page)).toHaveText(notDeleted);

  let held = 0;
  answer = () => (held += 1);
  await press(page, 'Delete');
  await expect.poll(() => held).toBe(1);
  // it is being deleted: no way back
  await expect(deleteQuestion(page).getByRole('button', { name: 'Cancel' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.evaluate(() => history.back());
  await expect(deleteQuestion(page)).toBeVisible();
  await page.clock.fastForward(11_000);
  await expect(alert(page)).toHaveText(notDeleted);

  await press(page, 'Cancel');
  await expect(posts(page)).toHaveCount(1);
});

test('[005-AC77] without internet the post is not deleted, and not by itself later', async ({ page, context, account }) => {
  const { id } = await openOwn(page, account!.username);
  const sent = countChanges(page, id);
  await choose(page, 'Delete');
  await context.setOffline(true);
  await press(page, 'Delete');
  await expect(alert(page)).toHaveText(connectionLost);
  await context.setOffline(false);
  await page.waitForTimeout(1_000);
  expect(sent).toEqual([]);

  // it disappears while the post is being deleted
  let held = 0;
  const hold = () => void (held += 1);
  await page.route(`**/api/posts/${id}`, hold);
  await press(page, 'Delete');
  await expect.poll(() => held).toBe(1);
  await context.setOffline(true);
  await expect(alert(page)).toHaveText(connectionLost, { timeout: 3_000 });
  await page.unroute(`**/api/posts/${id}`, hold);
  await context.setOffline(false);
  await page.waitForTimeout(1_000);
  expect(sent).toEqual(['DELETE']);
  await expect(page.getByRole('article', { includeHidden: true })).toHaveCount(1);

  await press(page, 'Delete');
  await expect(posts(page)).toHaveCount(0);
});

for (const place of places) {
  test(`[005-AC64] a post that was already deleted in another tab goes without an error (${place})`, async ({ page, account }) => {
    const { id } = await openOwn(page, account!.username, place);
    await choose(page, 'Delete');
    expect((await page.request.delete(`${webUrl}/api/posts/${id}`)).status()).toBe(204);

    await press(page, 'Delete');

    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(page).toHaveURL('/');
    await expect(emptyFeed(page)).toBeVisible();
    await expect(posts(page)).toHaveCount(0);
  });
}
