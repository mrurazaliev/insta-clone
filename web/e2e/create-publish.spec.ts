import type { Route } from '@playwright/test';
import { colourAt, edges } from './colours';
import { caption, choose, chooseShape, createWindow, drag, file, frame, inWindow, names, openCaption, openWindow, picture, strip, zoom } from './create-window';
import { expect, test, webUrl, type Page } from './fixtures';
import { blue, green, png, red, yellow } from './pictures';
import { onlyPostsOf, publish } from './posts';

const share = (page: Page) => inWindow(page, 'Share').click();
const posts = (page: Page) => page.getByRole('main').getByRole('article');
const photoOf = (page: Page, n = 1) => posts(page).first().getByRole('img', { name: `Photo ${n} of` });
const next = (page: Page) => posts(page).first().getByRole('button', { name: 'Next photo' });

const redOne = picture('red.png', png(400, 400, [[red]]));
const greenOne = picture('green.png', png(400, 400, [[green]]));
const blueOne = picture('blue.png', png(400, 400, [[blue]]));

async function expectPublished(page: Page) {
  await expect(createWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/');
}

test.beforeEach(({ page, account }) => onlyPostsOf(page, account!.username));

test('[005-AC80] [005-AC15] from another section: Home with the new post first, without a reload', async ({ page, account }) => {
  await publish(page.request, { caption: 'an older one' });
  await openCaption(page, [redOne, greenOne, blueOne]);
  await page.evaluate(() => Object.assign(window, { sameTab: true }));
  await caption(page).fill('a new one');

  await share(page);

  await expectPublished(page);
  await expect(posts(page)).toHaveCount(2);
  await expect(posts(page).first()).toContainText('a new one');
  await expect(posts(page).first().getByRole('heading')).toHaveText(account!.username);
  await expect(photoOf(page)).toHaveAccessibleName(`Photo 1 of 3 by ${account!.username}`);
  expect(await page.evaluate(() => 'sameTab' in window)).toBe(true);
});

test('[005-AC80] on Home the new post appears above the others', async ({ page }) => {
  for (const text of ['the first', 'the second']) await publish(page.request, { caption: text });
  await openCaption(page, [redOne], '/');
  await page.evaluate(() => window.scrollTo(0, 500));
  await caption(page).fill('the third');

  await share(page);

  await expectPublished(page);
  await expect(posts(page)).toHaveCount(3);
  await expect(posts(page).first()).toContainText('the third');
  await expect(posts(page).first().getByRole('heading')).toBeInViewport();
});

test('[005-AC80] the first post of the site takes the place of the empty feed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('main').getByRole('button', { name: 'Create post' }).click();
  await choose(page, [redOne]);
  await inWindow(page, 'Next').click();

  await share(page);

  await expectPublished(page);
  await expect(posts(page)).toHaveCount(1);
  await expect(page.getByRole('main')).toBeFocused();
});

test('[005-AC11] the published photo is the part that was in the frame', async ({ page }) => {
  // each quarter has its own colour
  const four = picture('four.png', png(1600, 1200, [[red, green], [blue, yellow]]));
  await openWindow(page);
  await choose(page, [four, four]);
  await expect(strip(page)).toHaveCount(2);
  await chooseShape(page, '4:5');
  // the first one: the upper left part and a little of the others
  await zoom(page).fill('1.5');
  await drag(page, 0.2, 0.15);
  const places = [[0.1, 0.1], [0.55, 0.1], [0.68, 0.1], [0.75, 0.1], [0.1, 0.62], [0.1, 0.75], [0.9, 0.9], [0.68, 0.68]] as const;
  const framed = [];
  for (const [x, y] of places) framed.push(await colourAt(frame(page), x, y));
  expect(new Set(framed)).toEqual(new Set(['red', 'green', 'blue', 'yellow']));
  await inWindow(page, 'Next').click();

  await share(page);

  await expectPublished(page);
  await expect(photoOf(page)).toBeVisible();
  await expect.poll(() => photoOf(page).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  // the dots and the buttons are not over these places
  const published = [];
  for (const [x, y] of places) published.push(await colourAt(photoOf(page), x, y));
  expect(published).toEqual(framed);
});

test('[005-AC13] the photos stand in the chosen order', async ({ page }) => {
  await openWindow(page);
  await choose(page, [redOne, greenOne, blueOne]);
  await expect(strip(page)).toHaveCount(3);
  await inWindow(page, 'Move later').click();
  await inWindow(page, 'Move later').click();
  expect(await names(page)).toEqual(['green.png', 'blue.png', 'red.png']);
  await inWindow(page, 'Next').click();

  await share(page);

  await expectPublished(page);
  for (const [i, colour] of ['green', 'blue', 'red'].entries()) {
    await expect(photoOf(page, i + 1)).toBeInViewport({ ratio: 0.9 });
    await expect.poll(() => colourAt(photoOf(page, i + 1), 0.5, 0.2)).toBe(colour);
    if (i < 2) await next(page).click();
  }
});

test('[005-AC14] from the caption back to the first step and forward again nothing is lost', async ({ page }) => {
  await openWindow(page);
  await choose(page, [redOne, picture('striped.png', png(600, 300, [[red, green, blue, yellow]]))]);
  await expect(strip(page)).toHaveCount(2);
  await chooseShape(page, '4:5');
  await strip(page).nth(1).click();
  await drag(page, 0.9);
  const seen = await edges(frame(page));
  await inWindow(page, 'Move earlier').click();
  await inWindow(page, 'Next').click();
  await caption(page).fill('line one\nline two');

  await inWindow(page, 'Back').click();
  await inWindow(page, 'Back').click();
  await expect(createWindow(page).getByText('Drag photos and videos here')).toBeVisible();
  await inWindow(page, 'Next').click();
  expect(await names(page)).toEqual(['striped.png', 'red.png']);
  expect(await edges(frame(page))).toEqual(seen);
  await inWindow(page, 'Next').click();

  await expect(caption(page)).toHaveValue('line one\nline two');
});

test('[005-AC16] a caption of spaces is no caption', async ({ page }) => {
  await openCaption(page, [redOne]);
  await caption(page).fill('  \n ');

  await share(page);

  await expectPublished(page);
  await expect(photoOf(page)).toBeVisible();
  await expect(posts(page).getByRole('paragraph')).toHaveCount(0);
});

test('[005-AC90] the caption keeps its lines and loses the empty edges', async ({ page }) => {
  await openCaption(page, [redOne]);
  await caption(page).fill('\n\n  first\n  second  \n\n');

  await share(page);

  await expectPublished(page);
  expect(await posts(page).first().getByRole('paragraph').innerText()).toBe('first\n  second');
});

test('[005-AC17] the counter follows the caption', async ({ page }) => {
  await openCaption(page, [redOne]);
  await expect(createWindow(page).getByText('0 / 2200', { exact: true })).toBeVisible();

  await caption(page).fill('привет 🙂\nпока ');

  await expect(createWindow(page).getByText('13 / 2200', { exact: true })).toBeVisible();
});

test('[005-AC18] a caption that is too long is not sent and not cut', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (request) => request.method() === 'POST' && sent.push(request.url()));
  await openCaption(page, [redOne]);
  await caption(page).fill('a'.repeat(2201));

  await share(page);

  await expect(createWindow(page).getByText('No more than 2,200 characters')).toBeVisible();
  await expect(caption(page)).toHaveValue('a'.repeat(2201));
  await expect(caption(page)).toBeFocused();
  expect(sent).toEqual([]);

  await caption(page).fill('a'.repeat(2200));
  await expect(createWindow(page).getByText('No more than 2,200 characters')).toHaveCount(0);
  await share(page);
  await expectPublished(page);
});

test('[005-AC19] while the post is being sent: how many photos are sent, no second post, no way out', async ({ page }) => {
  const held: Route[] = [];
  let posted = 0;
  await page.route('**/api/photos*', (route) => void held.push(route));
  await page.route('**/api/posts', (route) => {
    posted += 1;
    return route.fallback();
  });
  await openCaption(page, [redOne, greenOne, blueOne]);
  await caption(page).fill('once');

  await inWindow(page, 'Share').dblclick();

  for (const n of [0, 1, 2]) {
    await expect(createWindow(page).getByText(`Sharing… ${n} of 3`)).toBeVisible();
    await expect.poll(() => held.length).toBe(n + 1);
    await page.keyboard.press('Escape');
    await expect(inWindow(page, 'Close')).toBeDisabled();
    await expect(inWindow(page, 'Share')).toHaveCount(0);
    await expect(caption(page)).not.toBeEditable();
    await held[n]!.fallback();
  }

  await expectPublished(page);
  expect([held.length, posted]).toEqual([3, 1]);
  await expect(posts(page)).toHaveCount(1);
});

test('[005-AC79] a photo of a turned phone is upright in the post', async ({ page }) => {
  await openWindow(page);
  await choose(page, [file('turned.jpg', 'image/jpeg')]);
  await chooseShape(page, '1.91:1');
  await inWindow(page, 'Next').click();

  await share(page);

  await expectPublished(page);
  await expect.poll(() => edges(photoOf(page))).toEqual(['pure red', 'pure blue']);
});

test('[005-AC89] of an animated photo the first frame is published', async ({ page }) => {
  await openCaption(page, [file('animated.webp', 'image/webp'), file('animated.png', 'image/png')]);

  await share(page);

  await expectPublished(page);
  for (const n of [1, 2]) {
    await expect(photoOf(page, n)).toBeInViewport({ ratio: 0.9 });
    await expect.poll(() => colourAt(photoOf(page, n), 0.5, 0.2)).toBe('pure red');
    if (n === 1) await next(page).click();
  }
});

test('[005-AC15] nothing of the original file reaches the server', async ({ page }) => {
  const sent: { type?: string; start: string }[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(`${webUrl}/api/photos`)) sent.push({ type: request.headers()['content-type'], start: request.postDataBuffer()?.toString('hex', 0, 3) ?? '' });
  });
  await openCaption(page, [redOne]);

  await share(page);

  await expectPublished(page);
  // the PNG was cut and became a JPEG
  expect(sent).toEqual([{ type: 'image/jpeg', start: 'ffd8ff' }]);
});

test('[005-AC80] after Home could not be loaded, the new post is still shown', async ({ page }) => {
  let fails = true;
  await page.route('**/api/feed*', (route) => (fails ? route.fulfill({ status: 500, json: { code: 'server_error' } }) : route.fallback()));
  await openCaption(page, [redOne], '/');
  await caption(page).fill('after the error');
  fails = false;

  await share(page);

  await expectPublished(page);
  await expect(posts(page).first()).toContainText('after the error');
});
