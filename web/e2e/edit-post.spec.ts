import type { Route } from '@playwright/test';
import { createAccount, expect, prefer, test, visitorAddress, webUrl, type Page } from './fixtures';
import { choose, countChanges, discard, editWindow, emptyFeed, field, openOwn, options, places, posts, save } from './own-post';
import { fakeFeed, madeUpPost, madeUpPosts, publish } from './posts';

const notSaved = "Couldn't save. Try again.";
const connectionLost = "Connection lost. Try again when you're back online.";
const alert = (page: Page) => editWindow(page).getByRole('alert');

test('[005-AC56] «…» is on one\'s own post only', async ({ page, account, playwright }) => {
  await openOwn(page, account!.username, 'page');
  await expect(options(page)).toHaveAttribute('title', 'Post options');
  await options(page).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Edit caption', 'Delete']);
  await page.keyboard.press('Escape');

  await prefer(page.request, { locale: 'ru' });
  await page.reload();
  await page.getByRole('button', { name: 'Действия с публикацией' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Изменить подпись', 'Удалить']);

  const other = await playwright.request.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
  await createAccount(other);
  const { id } = await publish(other);
  await prefer(page.request, { locale: 'en' });
  await page.goto(`/p/${id}`);
  await expect(posts(page)).toBeVisible();
  await expect(options(page)).toHaveCount(0);
});

for (const place of places) {
  test(`[005-AC57] a new caption is seen without a reload (${place})`, async ({ page, account }) => {
    const { id } = await openOwn(page, account!.username, place);
    await page.evaluate(() => Object.assign(window, { sameTab: true }));
    await choose(page, 'Edit caption');
    await expect(field(page)).toHaveValue('the old caption');

    await field(page).fill('  a new caption\nin two lines ');
    await save(page).click();

    await expect(editWindow(page)).toHaveCount(0);
    await expect(posts(page).getByRole('paragraph')).toHaveText('a new caption\nin two lines');
    // the same post in the other place
    if (place === 'feed') await posts(page).locator('a:has(time)').click();
    else await page.getByRole('link', { name: 'Home', exact: true }).first().click();
    await expect(page).toHaveURL(place === 'feed' ? `/p/${id}` : '/');
    await expect(posts(page).getByRole('paragraph')).toHaveText('a new caption\nin two lines');
    expect(await page.evaluate(() => 'sameTab' in window)).toBe(true);
  });
}

test('[005-AC57] a caption can be taken away and written anew', async ({ page, account }) => {
  await openOwn(page, account!.username);
  await choose(page, 'Edit caption');
  await field(page).fill('');
  await save(page).click();
  await expect(editWindow(page)).toHaveCount(0);
  await expect(posts(page).getByRole('paragraph')).toHaveCount(0);

  await choose(page, 'Edit caption');
  await field(page).fill('again');
  await save(page).click();
  await expect(posts(page).getByRole('paragraph')).toHaveText('again');
});

test('[005-AC76] a caption that is too long is not sent and not cut', async ({ page, account }) => {
  const { id } = await openOwn(page, account!.username);
  const sent = countChanges(page, id);
  await choose(page, 'Edit caption');
  await field(page).fill('🙂'.repeat(2201));
  await expect(editWindow(page).getByText('2201 / 2200')).toBeVisible();

  await save(page).click();

  await expect(editWindow(page).getByText('No more than 2,200 characters')).toBeVisible();
  await expect(field(page)).toHaveValue('🙂'.repeat(2201));
  expect(sent).toEqual([]);
});

test('[005-AC58] a failure of the server and silence: the text stays, the post keeps its caption', async ({ page, account }) => {
  await page.clock.install();
  const { id } = await openOwn(page, account!.username);
  let answer: (route: Route) => unknown = (route) => route.fulfill({ status: 500, json: { code: 'server_error' } });
  await page.route(`**/api/posts/${id}`, (route) => answer(route));
  await choose(page, 'Edit caption');
  await field(page).fill('a new caption');

  await save(page).click();
  await expect(alert(page)).toHaveText(notSaved);
  await expect(field(page)).toHaveValue('a new caption');
  await expect(field(page)).toBeEditable();

  answer = (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable' } });
  await save(page).click();
  await expect(alert(page)).toHaveText(notSaved);

  let held = 0;
  answer = () => (held += 1);
  await save(page).click();
  await expect.poll(() => held).toBe(1);
  await expect(alert(page)).toHaveCount(0);
  await expect(save(page)).toBeDisabled();
  await page.clock.fastForward(11_000);
  await expect(alert(page)).toHaveText(notSaved);
  await expect(page.getByRole('article', { includeHidden: true }).getByText('the old caption')).toBeAttached();

  answer = (route) => route.fallback();
  await save(page).click();
  await expect(editWindow(page)).toHaveCount(0);
  await expect(posts(page).getByRole('paragraph')).toHaveText('a new caption');
});

test('[005-AC77] without internet a caption is not saved, and not by itself later', async ({ page, context, account }) => {
  const { id } = await openOwn(page, account!.username);
  const sent = countChanges(page, id);
  await choose(page, 'Edit caption');
  await field(page).fill('a new caption');
  await context.setOffline(true);
  await save(page).click();
  await expect(alert(page)).toHaveText(connectionLost);
  await context.setOffline(false);

  // it disappears while the caption is being saved
  let held = 0;
  const hold = () => void (held += 1);
  await page.route(`**/api/posts/${id}`, hold);
  await save(page).click();
  await expect.poll(() => held).toBe(1);
  await context.setOffline(true);
  await expect(alert(page)).toHaveText(connectionLost, { timeout: 3_000 });
  await expect(field(page)).toHaveValue('a new caption');
  await page.unroute(`**/api/posts/${id}`, hold);
  await context.setOffline(false);
  await page.waitForTimeout(1_000);
  expect(sent).toEqual(['PATCH']);

  await save(page).click();
  await expect(posts(page).getByRole('paragraph')).toHaveText('a new caption');
});

const ways = [
  ['the cross', (page: Page) => editWindow(page).getByRole('button', { name: 'Close' }).click()],
  ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ['«Back»', (page: Page) => page.evaluate(() => history.back())],
] as const;

for (const [name, leave] of ways) {
  test(`[005-AC59] ${name} asks when the caption was changed`, async ({ page, account }) => {
    await page.goto('/explore');
    const { id } = await openOwn(page, account!.username, 'page');
    const sent = countChanges(page, id);

    // nothing was changed: closed at once
    await choose(page, 'Edit caption');
    await expect(field(page)).toBeVisible();
    await leave(page);
    await expect(editWindow(page)).toHaveCount(0);
    await expect(options(page)).toBeFocused();

    await choose(page, 'Edit caption');
    await field(page).fill('a new caption');
    await leave(page);
    await discard(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(field(page)).toHaveValue('a new caption');

    await leave(page);
    await discard(page).getByRole('button', { name: 'Discard' }).click();
    await expect(editWindow(page)).toHaveCount(0);
    await expect(posts(page).getByRole('paragraph')).toHaveText('the old caption');
    await expect(options(page)).toBeFocused();
    expect(sent).toEqual([]);

    await expect(page).toHaveURL(`/p/${id}`);
    await page.goBack();
    await expect(page).toHaveURL('/explore');
  });
}

for (const place of places) {
  test(`[005-AC64] the post was deleted in another tab meanwhile (${place})`, async ({ page, account }) => {
    const { id } = await openOwn(page, account!.username, place);
    await choose(page, 'Edit caption');
    await field(page).fill('a new caption');
    expect((await page.request.delete(`${webUrl}/api/posts/${id}`)).status()).toBe(204);

    await save(page).click();

    await expect(alert(page)).toHaveText('Post unavailable');
    await editWindow(page).getByRole('button', { name: 'Close' }).click();
    // there is nothing to lose any more
    await expect(editWindow(page)).toHaveCount(0);
    await expect(page).toHaveURL('/');
    await expect(emptyFeed(page)).toBeVisible();
    await expect(posts(page)).toHaveCount(0);
  });
}

test('[005-AC59] [005-AC77] the window stays when newer posts push its post out of the feed', async ({ page, context }) => {
  const feed = await fakeFeed(page, madeUpPosts(10).map((post) => ({ ...post, own: true })));
  await page.goto('/');
  await options(page).nth(9).click();
  await page.getByRole('menuitem', { name: 'Edit caption' }).click();
  await field(page).fill('a new caption');

  await context.setOffline(true);
  feed.posts = [madeUpPost(0), ...feed.posts];
  const asked = feed.asked.length;
  await context.setOffline(false);
  await expect.poll(() => feed.asked.length).toBeGreaterThan(asked);
  await page.waitForTimeout(500);

  await expect(field(page)).toHaveValue('a new caption');
});

test('[005-AC59] [005-AC77] the window stays when the page of the post cannot be asked for again', async ({ page, context, account }) => {
  const { id } = await openOwn(page, account!.username, 'page');
  await choose(page, 'Edit caption');
  await field(page).fill('a new caption');
  let asked = 0;
  await page.route(`**/api/posts/${id}`, (route) => {
    asked += 1;
    return route.fulfill({ status: 500, json: { code: 'server_error' } });
  });

  await context.setOffline(true);
  await context.setOffline(false);
  await expect.poll(() => asked).toBeGreaterThan(0);
  await page.waitForTimeout(500);

  await expect(field(page)).toHaveValue('a new caption');
});
