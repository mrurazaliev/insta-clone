import type { Route } from '@playwright/test';
import { colourAt } from './colours';
import { caption, createWindow, inWindow, names, openCaption, picture } from './create-window';
import { expect, test, webUrl, type Page } from './fixtures';
import { png, red } from './pictures';
import { onlyPostsOf } from './posts';
import { clip, contentOf, holdPreparing, letPrepare, show } from './videos';

const redOne = picture('red.png', png(300, 300, [[red]]));
const files = [redOne, clip('wide.mp4'), clip('silent.mp4')];
const videoUrl = '**/api/photos/*/video';
const postsUrl = '**/api/posts';
const alert = (page: Page) => createWindow(page).getByRole('alert');
const share = (page: Page) => inWindow(page, 'Share').click();
const tryAgain = (page: Page) => inWindow(page, 'Try again').click();
const preparing = (page: Page, n: number) => createWindow(page).getByText(new RegExp(`^Preparing video ${n} of 2: \\d+%$`));

// What the window sends, in order.
function sentBy(page: Page) {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'POST') return;
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('/video')) sent.push('video');
    else if (pathname === '/api/photos') sent.push('photo');
    else if (pathname === '/api/posts') sent.push('post');
  });
  return sent;
}

const postsOf = async (page: Page, username: string) =>
  (await (await page.request.get(`${webUrl}/api/profiles/${username}/posts`)).json()).posts as { id: string; photos: number; isVideo: boolean }[];

async function expectOnePost(page: Page, username: string) {
  await expect(createWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/');
  const posts = await postsOf(page, username);
  expect(posts).toHaveLength(1);
  return (await page.request.get(`${webUrl}/api/posts/${posts[0]!.id}`)).json();
}

async function expectKept(page: Page) {
  await inWindow(page, 'Back').click();
  expect(await names(page)).toEqual(['red.png', 'wide.mp4', 'silent.mp4']);
  await inWindow(page, 'Next').click();
  await expect(caption(page)).toHaveValue('a caption');
}

async function openReady(page: Page) {
  const sent = sentBy(page);
  await openCaption(page, files);
  await caption(page).fill('a caption');
  return sent;
}

test.beforeEach(({ page, account }) => onlyPostsOf(page, account!.username));

test('[029-AC6] the videos are prepared one by one with a number and percents, then one post is made', async ({ page, account }) => {
  await holdPreparing(page);
  const sent = await openReady(page);

  await inWindow(page, 'Share').dblclick();
  await expect(preparing(page, 1)).toBeVisible();
  await expect(inWindow(page, 'Close')).toBeDisabled();
  expect(sent).toEqual([]);
  await letPrepare(page);

  const post = await expectOnePost(page, account!.username);
  expect([sent.filter((kind) => kind === 'photo').length, sent.filter((kind) => kind === 'video').length]).toEqual([3, 2]);
  expect([sent.at(-1), sent.filter((kind) => kind === 'post').length]).toEqual(['post', 1]);
  expect(post.videos.map((video: { hasSound: boolean } | null) => video && video.hasSound)).toEqual([null, true, false]);

  const { codec, sound, width, height } = await contentOf(await (await page.request.get(post.videos[1].link)).body());
  expect([codec, sound, width, height]).toEqual(['avc', 'aac', 720, 404]);
  // the cover is the first frame in the shape of the post, with black above and below
  const cover = await show(page, 'img', await (await page.request.get(post.photos[1])).body());
  expect([await colourAt(cover, 0.1, 0.5), await colourAt(cover, 0.9, 0.5)]).toEqual(['red', 'blue']);
  for (const y of [0.05, 0.95]) expect(await colourAt(cover, 0.5, y)).toBe('0,0,0');
});

test('[029-AC7] preparing fails: it is said, nothing is sent, «Try again» publishes', async ({ page, account }) => {
  await page.addInitScript(() => {
    const { encode } = VideoEncoder.prototype;
    Object.assign(window, { broken: true });
    VideoEncoder.prototype.encode = function (...args) {
      if ('broken' in window && window.broken) throw new Error('no memory');
      return encode.apply(this, args);
    };
  });
  const sent = await openReady(page);

  await share(page);
  await expect(alert(page)).toContainText("Couldn't prepare the video. Try again or choose another one.");
  expect(sent).toEqual([]);
  await expectKept(page);
  await share(page);
  await expect(alert(page)).toContainText("Couldn't prepare the video.");

  await page.evaluate(() => Object.assign(window, { broken: false }));
  await tryAgain(page);
  await expectOnePost(page, account!.username);
});

test('[029-AC7] sending fails on the second video: only what is missing is sent again, nothing is prepared again', async ({ page, account }) => {
  let n = 0;
  await page.route(videoUrl, (route) => {
    n += 1;
    return n === 2 ? route.fulfill({ status: 503, json: { code: 'service_unavailable' } }) : route.fallback();
  });
  const sent = await openReady(page);
  await share(page);
  await expect(alert(page)).toContainText("Couldn't send. Check your connection and try again.");
  expect(sent).not.toContain('post');
  sent.length = 0;

  await page.evaluate(() => (VideoEncoder.prototype.encode = () => { throw new Error('prepared again'); }));
  await tryAgain(page);

  await expectOnePost(page, account!.username);
  expect(sent).toEqual(['video', 'post']);
});

test('[029-AC7] the answer about the post is lost: the repeat makes no second one', async ({ page, account }) => {
  let isLost = false;
  await page.route(postsUrl, async (route) => {
    if (isLost || route.request().method() !== 'POST') return route.fallback();
    isLost = true;
    await route.fetch();
    await route.abort();
  });
  await openReady(page);
  await share(page);
  await expect(alert(page)).toBeVisible();

  await tryAgain(page);

  await expectOnePost(page, account!.username);
});

test('[029-AC7] files that waited too long are sent again', async ({ page, account }) => {
  const answers = [{ status: 500, json: { code: 'server_error' } }, { status: 409, json: { code: 'photos_missing' } }];
  await page.route(postsUrl, (route) => {
    const answer = route.request().method() === 'POST' && answers.shift();
    return answer ? route.fulfill(answer) : route.fallback();
  });
  const sent = await openReady(page);
  await share(page);
  await expect(alert(page)).toBeVisible();
  sent.length = 0;

  await tryAgain(page);

  await expectOnePost(page, account!.username);
  expect(sent.filter((kind) => kind === 'video')).toHaveLength(2);
  expect(sent.filter((kind) => kind === 'photo')).toHaveLength(3);
});

test('[029-AC8] «Cancel» while a video is being prepared: nothing is sent, everything is kept', async ({ page, account }) => {
  await holdPreparing(page);
  const sent = await openReady(page);
  await share(page);
  await expect(preparing(page, 1)).toBeVisible();

  await inWindow(page, 'Cancel').click();

  await expect(inWindow(page, 'Share')).toBeEnabled();
  await expect(alert(page)).toHaveCount(0);
  await letPrepare(page);
  await expectKept(page);
  expect(sent).toEqual([]);
  await share(page);
  await expectOnePost(page, account!.username);
});

test('[029-AC8] «Cancel» while a video is being sent, but not while the post is being made', async ({ page, account }) => {
  const held: Route[] = [];
  const hold = (route: Route) => void held.push(route);
  await page.route(videoUrl, hold);
  const sent = await openReady(page);
  await share(page);
  await expect.poll(() => held.length).toBe(1);

  await inWindow(page, 'Cancel').click();
  await expect(inWindow(page, 'Share')).toBeEnabled();
  expect(sent).not.toContain('post');
  await page.unroute(videoUrl, hold);

  const holdPost = (route: Route) => (route.request().method() === 'POST' ? void held.push(route) : route.fallback());
  await page.route(postsUrl, holdPost);
  await share(page);
  await expect.poll(() => held.length).toBe(2);
  await expect(inWindow(page, 'Cancel')).toHaveCount(0);
  await held[1]!.continue();
  await expectOnePost(page, account!.username);
});
