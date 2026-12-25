import type { Route } from '@playwright/test';
import { caption, choose, createWindow, drop, inWindow, names, openCaption, picture } from './create-window';
import { expect, test, type Page } from './fixtures';
import { blue, green, png, red } from './pictures';
import { onlyPostsOf, publish } from './posts';

const sendFailed = "Couldn't send. Check your connection and try again.";
const connectionLost = "Connection lost. Try again when you're back online.";
const tooMany = 'Too many requests. Try again later.';
const text = 'a quiet evening';

const files = [red, green, blue].map((colour, i) => picture(`${['red', 'green', 'blue'][i]}.png`, png(300, 300, [[colour]])));
const posts = (page: Page) => page.getByRole('main').getByRole('article');
const alert = (page: Page) => createWindow(page).getByRole('alert');
const share = (page: Page) => inWindow(page, 'Share').click();
const tryAgain = (page: Page) => inWindow(page, 'Try again').click();

// The window with three photos and a caption, and a count of what it sends.
async function openReady(page: Page) {
  const sent = { photos: 0, posts: 0, ids: [] as string[] };
  page.on('request', (request) => {
    if (request.method() !== 'POST') return;
    if (request.url().includes('/api/photos')) sent.photos += 1;
    if (request.url().endsWith('/api/posts')) {
      sent.posts += 1;
      sent.ids.push(request.postDataJSON().requestId);
    }
  });
  await openCaption(page, files);
  await caption(page).fill(text);
  return sent;
}

async function expectKept(page: Page) {
  await expect(caption(page)).toHaveValue(text);
  await expect(caption(page)).toBeEditable();
  await inWindow(page, 'Back').click();
  expect(await names(page)).toEqual(['red.png', 'green.png', 'blue.png']);
  await inWindow(page, 'Next').click();
}

async function expectOnePost(page: Page) {
  await expect(createWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/');
  await expect(posts(page)).toHaveCount(1);
  await expect(posts(page).getByRole('img', { name: /^Photo 1 of / })).toBeVisible();
  await page.reload();
  await expect(posts(page)).toHaveCount(1);
  await expect(posts(page)).toContainText(text);
}

const photosUrl = '**/api/photos*';
const postsUrl = '**/api/posts';

test.beforeEach(({ page, account }) => onlyPostsOf(page, account!.username));

for (const [name, url] of [['a photo', photosUrl], ['the post', postsUrl]] as const) {
  test(`[005-AC20] a failure of the server on ${name}: everything is kept, «Try again» publishes`, async ({ page }) => {
    let answer = { status: 500, json: { code: 'server_error' } };
    const refuse = (route: Route) => route.fulfill(answer);
    await page.route(url, refuse);
    await openReady(page);

    await share(page);
    await expect(alert(page)).toContainText(sendFailed);
    await expectKept(page);

    answer = { status: 503, json: { code: 'service_unavailable' } };
    await share(page);
    await expect(alert(page)).toContainText(sendFailed);

    await page.unroute(url, refuse);
    await tryAgain(page);
    await expectOnePost(page);
  });
}

test('[005-AC20] silence: 60 seconds for a photo, 10 for the post', async ({ page }) => {
  await page.clock.install();
  let held = 0;
  const hold = () => void (held += 1);
  await page.route(photosUrl, hold);
  const sent = await openReady(page);

  await share(page);
  await expect.poll(() => held).toBe(1);
  await page.clock.fastForward(58_000);
  await expect(createWindow(page).getByText('Sharing… 0 of 3')).toBeVisible();
  await page.clock.fastForward(3_000);
  await expect(alert(page)).toContainText(sendFailed);
  await expectKept(page);

  await page.unroute(photosUrl, hold);
  await page.route(postsUrl, hold);
  await share(page);
  await expect.poll(() => held).toBe(2);
  await page.clock.fastForward(11_000);
  await expect(alert(page)).toContainText(sendFailed);
  await expect(caption(page)).toHaveValue(text);

  await page.unroute(postsUrl, hold);
  await tryAgain(page);
  await expectOnePost(page);
  // the photos of the second try were not sent once more
  expect(sent.photos).toBe(4);
  expect(new Set(sent.ids).size).toBe(1);
});

test('[005-AC21] without internet nothing is sent, and it is not sent by itself later', async ({ page, context }) => {
  const sent = await openReady(page);
  await context.setOffline(true);

  await share(page);
  await expect(alert(page)).toContainText(connectionLost);
  await expect(caption(page)).toBeEditable();

  await context.setOffline(false);
  await page.waitForTimeout(1_000);
  expect(sent).toEqual({ photos: 0, posts: 0, ids: [] });
  await expectKept(page);

  await share(page);
  await expectOnePost(page);
});

test('[005-AC21] the internet disappears while a photo is being sent', async ({ page, context }) => {
  const held: Route[] = [];
  const hold = (route: Route) => void held.push(route);
  await page.route(photosUrl, hold);
  const sent = await openReady(page);
  await share(page);
  await expect.poll(() => held.length).toBe(1);

  await context.setOffline(true);
  await expect(alert(page)).toContainText(connectionLost, { timeout: 3_000 });
  await page.unroute(photosUrl, hold);
  await context.setOffline(false);
  await page.waitForTimeout(1_000);
  expect([sent.photos, sent.posts]).toEqual([1, 0]);

  await tryAgain(page);
  await expectOnePost(page);
});

// the server creates the post, but its answer does not reach the page
async function loseAnswer(page: Page) {
  let lost = false;
  await page.route(postsUrl, async (route) => {
    if (lost) return route.fallback();
    lost = true;
    expect((await route.fetch()).status()).toBe(201);
    await route.abort('connectionreset');
  });
}

test('[005-AC22] [005-AC71] after a lost answer only «Try again» and closing are left, and the post is one', async ({ page }) => {
  await loseAnswer(page);
  const sent = await openReady(page);

  await share(page);

  await expect(alert(page)).toContainText(sendFailed);
  await expect(caption(page)).toHaveValue(text);
  await expect(caption(page)).not.toBeEditable();
  await expect(inWindow(page, 'Back')).toHaveCount(0);
  await expect(inWindow(page, 'Share')).toHaveCount(0);
  await expect(inWindow(page, 'Close')).toBeEnabled();
  // photos cannot be added either
  await drop(page, [picture('more.png', png(50, 50))]);
  await page.waitForTimeout(500);
  await expect(caption(page)).toBeVisible();

  await tryAgain(page);

  await expectOnePost(page);
  expect([sent.photos, sent.posts, new Set(sent.ids).size]).toEqual([3, 2, 1]);
});

test('[005-AC71] while the repeat fails without an answer about the post, the window stays locked', async ({ page, context }) => {
  await loseAnswer(page);
  await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);

  // neither the lost internet nor a broken database says whether the post exists
  await context.setOffline(true);
  await tryAgain(page);
  await expect(alert(page)).toContainText(connectionLost);
  await expect(caption(page)).not.toBeEditable();
  await context.setOffline(false);
  const broken = (route: Route) => route.fulfill({ status: 503, json: { code: 'service_unavailable' } });
  await page.route(postsUrl, broken);
  await tryAgain(page);
  await expect(alert(page)).toContainText(sendFailed);
  await expect(caption(page)).not.toBeEditable();

  await page.unroute(postsUrl, broken);
  await tryAgain(page);
  await expectOnePost(page);
});

test('[005-AC32] the server refuses the second photo: its name and the reason', async ({ page }) => {
  let n = 0;
  await page.route(photosUrl, (route) => {
    n += 1;
    return n === 2 ? route.fulfill({ status: 422, json: { code: 'photo_rejected', reason: 'broken' } }) : route.fallback();
  });
  const sent = await openReady(page);

  await share(page);

  await expect(alert(page)).toHaveText("green.png: couldn't open the photo");
  expect(sent.posts).toBe(0);
  await expectKept(page);

  // without that photo the post is fine
  await inWindow(page, 'Back').click();
  await createWindow(page).getByRole('list').getByRole('button').nth(1).click();
  await inWindow(page, 'Remove photo').click();
  await inWindow(page, 'Next').click();
  await share(page);
  await expectOnePost(page);
});

test('[005-AC33] the 21st post in an hour is refused, everything is kept', async ({ page }) => {
  for (let i = 0; i < 20; i++) await publish(page.request, { photos: [png(20, 20)] });
  await openReady(page);

  await share(page);

  await expect(alert(page)).toHaveText(tooMany);
  await expectKept(page);
});

test('[005-AC34] too many photos in an hour are refused with the same message', async ({ page }) => {
  await page.route(photosUrl, (route) => route.fulfill({ status: 429, json: { code: 'too_many_requests' } }));
  const sent = await openReady(page);

  await share(page);

  await expect(alert(page)).toHaveText(tooMany);
  expect(sent.posts).toBe(0);
  await expectKept(page);
});

test('[005-AC78] «Cancel» between photos: no post, everything is kept', async ({ page }) => {
  const held: Route[] = [];
  const hold = (route: Route) => (held.length === 1 ? void held.push(route) : (held.push(route), route.fallback()));
  await page.route(photosUrl, hold);
  const sent = await openReady(page);
  await share(page);
  await expect(createWindow(page).getByText('Sharing… 1 of 3')).toBeVisible();
  await expect.poll(() => held.length).toBe(2);

  await inWindow(page, 'Cancel').click();

  await expect(inWindow(page, 'Share')).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  expect([sent.photos, sent.posts]).toEqual([2, 0]);
  await expectKept(page);

  await page.unroute(photosUrl, hold);
  await share(page);
  await expectOnePost(page);
  // the first photo was already there
  expect(sent.photos).toBe(4);
});

test('[005-AC78] while the post itself is being created there is no «Cancel»', async ({ page }) => {
  const held: Route[] = [];
  await page.route(postsUrl, (route) => void held.push(route));
  await openReady(page);

  await share(page);

  await expect(createWindow(page).getByText('Sharing… 3 of 3')).toBeVisible();
  await expect.poll(() => held.length).toBe(1);
  await expect(inWindow(page, 'Cancel')).toHaveCount(0);
  await held[0]!.fallback();
  await expectOnePost(page);
});

test('[005-AC87] photos that are gone from the server are sent again', async ({ page }) => {
  let n = 0;
  await page.route(postsUrl, (route) => {
    n += 1;
    if (n === 1) return route.fulfill({ status: 500, json: { code: 'server_error' } });
    // the window stood open for more than 6 hours
    if (n === 2) return route.fulfill({ status: 409, json: { code: 'photos_missing' } });
    return route.fallback();
  });
  const sent = await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);
  expect(sent.photos).toBe(3);

  await tryAgain(page);

  await expectOnePost(page);
  expect([sent.photos, sent.posts]).toEqual([6, 3]);
});

test('[005-AC87] when they are refused once more, it is a failure and not an endless circle', async ({ page }) => {
  await page.route(postsUrl, (route) => route.fulfill({ status: 409, json: { code: 'photos_missing' } }));
  const sent = await openReady(page);

  await share(page);

  await expect(alert(page)).toContainText(sendFailed);
  expect([sent.photos, sent.posts]).toEqual([3, 1]);
  await expectKept(page);
});

test('[005-AC20] a photo added after a failure is sent with the others', async ({ page }) => {
  let fails = true;
  await page.route(postsUrl, (route) => (fails ? route.fulfill({ status: 500, json: { code: 'server_error' } }) : route.fallback()));
  const sent = await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);
  fails = false;

  await inWindow(page, 'Back').click();
  await choose(page, [picture('more.png', png(50, 50))]);
  await expect(createWindow(page).getByRole('list').getByRole('button')).toHaveCount(4);
  await inWindow(page, 'Next').click();
  // the old message is about another try
  await expect(alert(page)).toHaveCount(0);
  await share(page);

  await expectOnePost(page);
  expect(sent.photos).toBe(4);
  await expect(posts(page).getByRole('img', { name: /^Photo 1 of 4 / })).toBeVisible();
});

test('[005-AC71] too many requests do not say whether the post exists', async ({ page }) => {
  await loseAnswer(page);
  await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);
  const limited = (route: Route) => route.fulfill({ status: 429, json: { code: 'too_many_requests' } });
  await page.route(postsUrl, limited);

  await tryAgain(page);

  await expect(alert(page)).toContainText(tooMany);
  await expect(caption(page)).not.toBeEditable();
  await page.unroute(postsUrl, limited);
  await tryAgain(page);
  await expectOnePost(page);
});

test('[005-AC15] «Try again» waits for a photo that is still being read', async ({ page }) => {
  await page.route(postsUrl, (route) => route.fulfill({ status: 500, json: { code: 'server_error' } }));
  await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);
  // a photo that takes long to read
  await page.evaluate(() => void (Blob.prototype.arrayBuffer = () => new Promise(() => {})));

  await drop(page, [picture('more.png', png(50, 50))]);

  await expect(inWindow(page, 'Share')).toBeDisabled();
  await expect(inWindow(page, 'Try again')).toBeDisabled();
});
