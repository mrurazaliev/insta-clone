import type { Route } from '@playwright/test';
import { colourAt } from './colours';
import { drop, picture } from './create-window';
import { expect, test, webUrl, type Page } from './fixtures';
import { blue, png } from './pictures';
import {
  chooseFile,
  framed,
  hasRing,
  inStoryWindow,
  openSavedPhoto,
  openStoryWindow,
  own,
  publishStory,
  savedStories,
  storyWindow,
} from './stories';
import { clip } from './videos';

const sendFailed = "Couldn't send. Check your connection and try again.";
const connectionLost = "Connection lost. Try again when you're back online.";
const tooMany = 'Too many requests. Try again later.';

const filesUrl = '**/api/story-files*';
const storiesUrl = '**/api/stories';

const photo = picture('red.png', png(90, 160));
const other = picture('blue.png', png(90, 160, [[blue]]));
const alert = (page: Page) => storyWindow(page).getByRole('alert');
const sharing = (page: Page) => storyWindow(page).getByText('Sharing…');
const share = (page: Page) => inStoryWindow(page, 'Share').click();
const tryAgain = (page: Page) => inStoryWindow(page, 'Try again').click();
const question = (page: Page) => page.getByRole('alertdialog', { name: /^Discard changes\?/ });

// The window with a photo in it, and a count of what it sends.
async function openReady(page: Page) {
  const sent = { files: 0, stories: 0, ids: [] as string[] };
  page.on('request', (request) => {
    if (request.method() !== 'POST') return;
    if (request.url().includes('/api/story-files')) sent.files += 1;
    if (request.url().endsWith('/api/stories')) {
      sent.stories += 1;
      sent.ids.push(request.postDataJSON().requestId);
    }
  });
  await openStoryWindow(page);
  await chooseFile(page, photo);
  await expect(framed(page, 'red.png')).toBeVisible();
  return sent;
}

async function expectKept(page: Page) {
  await expect(framed(page, 'red.png')).toBeVisible();
  await expect(inStoryWindow(page, 'Another file')).toBeEnabled();
  await expect(inStoryWindow(page, 'Share')).toBeEnabled();
}

async function expectOneStory(page: Page, author: string, colour = 'red') {
  await expect(storyWindow(page)).toHaveCount(0);
  await expect.poll(() => hasRing(own(page))).toBe(true);
  const stories = await savedStories(page.request, author);
  expect(stories).toHaveLength(1);
  expect(await colourAt(await openSavedPhoto(page, stories[0]!.id), 0.5, 0.5)).toBe(colour);
}

// keeps the requests to this address until they are let through
async function hold(page: Page, url: string) {
  const held: Route[] = [];
  const keep = (route: Route) => void held.push(route);
  await page.route(url, keep);
  return { held, stop: () => page.unroute(url, keep) };
}

// the server creates the Story, but its answer does not reach the page
async function loseAnswer(page: Page) {
  let lost = false;
  await page.route(storiesUrl, async (route) => {
    if (lost) return route.fallback();
    lost = true;
    expect((await route.fetch()).status()).toBe(201);
    await route.abort('connectionreset');
  });
}

async function expectLocked(page: Page) {
  await expect(framed(page, 'red.png')).toBeVisible();
  await expect(inStoryWindow(page, 'Try again')).toBeEnabled();
  await expect(inStoryWindow(page, 'Close')).toBeEnabled();
  await expect(inStoryWindow(page, 'Share')).toHaveCount(0);
  await expect(inStoryWindow(page, 'Another file')).toHaveCount(0);
  await drop(page, [other], storyWindow(page));
  await page.waitForTimeout(500);
  await expect(framed(page, 'red.png')).toBeVisible();
}

for (const [name, url] of [['the file', filesUrl], ['the Story', storiesUrl]] as const) {
  test(`[010-AC28] while ${name} is being sent the window cannot be closed or changed, and nothing is sent twice`, async ({ page, account }) => {
    const { held } = await hold(page, url);
    const sent = await openReady(page);
    // a double click
    await inStoryWindow(page, 'Share').dblclick();
    await expect.poll(() => held.length).toBe(1);

    await expect(sharing(page)).toBeVisible();
    await expect(inStoryWindow(page, 'Share')).toHaveCount(0);
    await expect(inStoryWindow(page, 'Close')).toBeDisabled();
    for (const leave of [() => page.keyboard.press('Escape'), () => page.evaluate(() => history.back()), () => page.evaluate(() => history.back())]) {
      await leave();
      await page.waitForTimeout(200);
      await expect(sharing(page)).toBeVisible();
      await expect(question(page)).toHaveCount(0);
      await expect(page).toHaveURL('/');
    }
    await drop(page, [other], storyWindow(page));
    await page.waitForTimeout(300);
    await expect(framed(page, 'red.png')).toBeVisible();

    await held[0]!.fallback();
    await expectOneStory(page, account!.username);
    expect([sent.files, sent.stories]).toEqual([1, 1]);
  });

  test(`[010-AC30] a failure of the server on ${name}: everything is kept, «Try again» publishes`, async ({ page, account }) => {
    let answer = { status: 500, json: { code: 'server_error' } };
    const refuse = (route: Route) => route.fulfill(answer);
    await page.route(url, refuse);
    await openReady(page);

    await share(page);
    await expect(alert(page)).toContainText(sendFailed);
    await expect(alert(page)).toBeInViewport({ ratio: 1 });
    await expectKept(page);

    answer = { status: 503, json: { code: 'service_unavailable' } };
    await share(page);
    await expect(alert(page)).toContainText(sendFailed);

    await page.unroute(url, refuse);
    await tryAgain(page);
    await expectOneStory(page, account!.username);
  });
}

test('[010-AC29] «Cancel» while the file is being sent: no Story, everything is kept', async ({ page, account }) => {
  const { held, stop } = await hold(page, filesUrl);
  const sent = await openReady(page);
  await share(page);
  await expect.poll(() => held.length).toBe(1);

  await inStoryWindow(page, 'Cancel').click();

  await expect(sharing(page)).toHaveCount(0);
  await expect(alert(page)).toHaveCount(0);
  await expectKept(page);
  await page.waitForTimeout(500);
  expect([sent.files, sent.stories]).toEqual([1, 0]);
  expect(await savedStories(page.request, account!.username)).toEqual([]);

  await stop();
  await share(page);
  await expectOneStory(page, account!.username);
});

test('[010-AC29] while the Story itself is being created there is no «Cancel»', async ({ page, account }) => {
  const { held } = await hold(page, storiesUrl);
  await openReady(page);

  await share(page);

  await expect.poll(() => held.length).toBe(1);
  await expect(sharing(page)).toBeVisible();
  await expect(inStoryWindow(page, 'Cancel')).toHaveCount(0);
  await held[0]!.fallback();
  await expectOneStory(page, account!.username);
});

test('[010-AC30] silence: 60 seconds for the file, 10 for the Story', async ({ page, account }) => {
  await page.clock.install();
  const file = await hold(page, filesUrl);
  const sent = await openReady(page);

  await share(page);
  await expect.poll(() => file.held.length).toBe(1);
  await page.clock.fastForward(58_000);
  await expect(sharing(page)).toBeVisible();
  await page.clock.fastForward(3_000);
  await expect(alert(page)).toContainText(sendFailed);
  await expectKept(page);

  await file.stop();
  const story = await hold(page, storiesUrl);
  await share(page);
  await expect.poll(() => story.held.length).toBe(1);
  await page.clock.fastForward(11_000);
  await expect(alert(page)).toContainText(sendFailed);
  // the Story may exist
  await expectLocked(page);

  await story.stop();
  await tryAgain(page);
  await expectOneStory(page, account!.username);
  // the file of the second try was not sent once more
  expect([sent.files, new Set(sent.ids).size]).toEqual([2, 1]);
});

test('[010-AC30] silence: 120 seconds for a video', async ({ page }) => {
  // its cover, a photo, goes first and gets its answer
  const file = await hold(page, '**/api/story-files?kind=video');
  await openStoryWindow(page);
  await chooseFile(page, clip('silent.mp4'));
  await page.clock.install();
  await share(page);
  await expect.poll(() => file.held.length).toBe(1);

  // longer than a photo has
  await page.clock.fastForward(118_000);
  await expect(sharing(page)).toBeVisible();
  await page.clock.fastForward(3_000);
  await expect(alert(page)).toContainText(sendFailed);
  await expect(inStoryWindow(page, 'Try again')).toBeEnabled();
  await file.stop();
});

test('[010-AC31] without internet nothing is sent, and it is not sent by itself later', async ({ page, account, context }) => {
  const sent = await openReady(page);
  await context.setOffline(true);

  await share(page);
  await expect(alert(page)).toContainText(connectionLost);
  await expect(inStoryWindow(page, 'Try again')).toBeVisible();

  await context.setOffline(false);
  await page.waitForTimeout(1_000);
  expect(sent).toEqual({ files: 0, stories: 0, ids: [] });
  await expectKept(page);

  await tryAgain(page);
  await expectOneStory(page, account!.username);
});

test('[010-AC31] the internet disappears while the file is being sent', async ({ page, account, context }) => {
  const { held, stop } = await hold(page, filesUrl);
  const sent = await openReady(page);
  await share(page);
  await expect.poll(() => held.length).toBe(1);

  await context.setOffline(true);
  await expect(alert(page)).toContainText(connectionLost, { timeout: 3_000 });
  await stop();
  await context.setOffline(false);
  await page.waitForTimeout(1_000);
  expect([sent.files, sent.stories]).toEqual([1, 0]);
  await expectKept(page);

  await tryAgain(page);
  await expectOneStory(page, account!.username);
});

test('[010-AC32] [010-AC33] after a lost answer only «Try again» and closing are left, and the Story is one', async ({ page, account }) => {
  await loseAnswer(page);
  const sent = await openReady(page);

  await share(page);

  await expect(alert(page)).toContainText(sendFailed);
  await expectLocked(page);

  await tryAgain(page);

  await expectOneStory(page, account!.username);
  expect([sent.files, sent.stories, new Set(sent.ids).size]).toEqual([1, 2, 1]);
});

test('[010-AC33] while the repeat fails without an answer about the Story, the window stays locked', async ({ page, account, context }) => {
  await loseAnswer(page);
  await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);

  await context.setOffline(true);
  await tryAgain(page);
  await expect(alert(page)).toContainText(connectionLost);
  await expectLocked(page);
  await context.setOffline(false);

  // neither a broken database nor too many requests say whether the Story exists
  for (const [status, code, text] of [[503, 'service_unavailable', sendFailed], [429, 'too_many_requests', tooMany]] as const) {
    const refuse = (route: Route) => route.fulfill({ status, json: { code } });
    await page.route(storiesUrl, refuse);
    await tryAgain(page);
    await expect(alert(page)).toContainText(text);
    await expectLocked(page);
    await page.unroute(storiesUrl, refuse);
  }

  await tryAgain(page);
  await expectOneStory(page, account!.username);
});

test('[010-AC33] after a lost answer the window can be closed', async ({ page }) => {
  await loseAnswer(page);
  await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);

  await inStoryWindow(page, 'Close').click();
  await question(page).getByRole('button', { name: 'Discard' }).click();

  await expect(storyWindow(page)).toHaveCount(0);
});

test('[010-AC32] a Story that was published by the lost request and deleted since is not published again', async ({ page, account }) => {
  await loseAnswer(page);
  await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);
  const [story] = await savedStories(page.request, account!.username);
  expect((await page.request.delete(`${webUrl}/api/stories/${story!.id}`)).status()).toBe(204);

  await tryAgain(page);

  await expect(storyWindow(page)).toHaveCount(0);
  expect(await hasRing(own(page))).toBe(false);
  expect(await savedStories(page.request, account!.username)).toEqual([]);
});

const reasons = [
  ['type', 'red.png: JPEG, PNG, WebP photos and MP4, MOV, WebM videos work'],
  ['weight', 'red.png: the photo is over 10 MB'],
  ['pixels', 'red.png: the photo is over 50 megapixels'],
  ['broken', "red.png: couldn't open the file"],
] as const;

test('[010-AC45] a file that the server refuses is named with the reason, another one can be published', async ({ page, account }) => {
  let reason = '';
  const refuse = (route: Route) => route.fulfill({ status: 422, json: { code: 'photo_rejected', reason } });
  await page.route(filesUrl, refuse);
  const sent = await openReady(page);

  for (const [name, text] of reasons) {
    reason = name;
    await share(page);
    await expect(alert(page)).toHaveText(text);
    await expectKept(page);
  }
  expect(sent.stories).toBe(0);

  await page.unroute(filesUrl, refuse);
  await chooseFile(page, other);
  await expect(framed(page, 'blue.png')).toBeVisible();
  // the message was about the other file
  await expect(alert(page)).toHaveCount(0);
  await share(page);
  await expectOneStory(page, account!.username, 'blue');
});

test('[010-AC46] the 21st Story in an hour is refused, everything is kept', async ({ page, account }) => {
  for (let i = 0; i < 20; i++) await publishStory(page.request, { photo: png(9, 16) });
  await openReady(page);

  await share(page);

  await expect(alert(page)).toHaveText(tooMany);
  await expect(framed(page, 'red.png')).toBeVisible();
  await expect(inStoryWindow(page, 'Another file')).toBeEnabled();
  await expect(inStoryWindow(page, 'Share')).toBeEnabled();
  expect(await savedStories(page.request, account!.username)).toHaveLength(20);
});

test('[010-AC46] too many files in an hour are refused with the same message', async ({ page }) => {
  await page.route(filesUrl, (route) => route.fulfill({ status: 429, json: { code: 'too_many_requests' } }));
  const sent = await openReady(page);

  await share(page);

  await expect(alert(page)).toHaveText(tooMany);
  expect(sent.stories).toBe(0);
  await expectKept(page);
});

const missing = (route: Route) => route.fulfill({ status: 409, json: { code: 'files_missing' } });

test('[010-AC48] a file that is gone from the server is sent again', async ({ page, account }) => {
  let n = 0;
  await page.route(storiesUrl, (route) => {
    n += 1;
    if (n === 1) return route.fulfill({ status: 500, json: { code: 'server_error' } });
    // the window stood open for more than 6 hours
    if (n === 2) return missing(route);
    return route.fallback();
  });
  const sent = await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);
  expect(sent.files).toBe(1);

  await tryAgain(page);

  await expectOneStory(page, account!.username);
  expect([sent.files, sent.stories]).toEqual([2, 3]);
});

test('[010-AC48] when it is refused once more, it is a failure and not an endless circle', async ({ page }) => {
  await page.route(storiesUrl, missing);
  const sent = await openReady(page);

  await share(page);

  await expect(alert(page)).toContainText(sendFailed);
  expect([sent.files, sent.stories]).toEqual([1, 1]);
  await expectKept(page);
});

test('[010-AC30] another file after a failure is the one that is published', async ({ page, account }) => {
  let fails = true;
  await page.route(storiesUrl, (route) => (fails ? route.fulfill({ status: 500, json: { code: 'server_error' } }) : route.fallback()));
  const sent = await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText(sendFailed);
  fails = false;

  await chooseFile(page, other);
  await expect(framed(page, 'blue.png')).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
  await share(page);

  await expectOneStory(page, account!.username, 'blue');
  expect(sent.files).toBe(2);
});
