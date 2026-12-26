import type { Route } from '@playwright/test';
import { colourAt, edges } from './colours';
import { expect, test, type Page } from './fixtures';
import { onlyPostsOf, publish } from './posts';
import { countSentReels, inReelWindow, openReelWith, publishedReel, reelVideo, reelWindow, savedReels, shareReel } from './reels';
import { clip } from './videos';

const notPrepared = "Couldn't prepare the video. Try again or choose another one.";
const alert = (page: Page) => reelWindow(page).getByRole('alert');
const preparing = (page: Page) => reelWindow(page).getByText(/^Preparing video… \d+%$/);
const caption = (page: Page) => reelWindow(page).getByRole('textbox', { name: 'Caption' });
const posts = (page: Page) => page.getByRole('main').getByRole('article');

// Preparing stands still until `window.go()`. Not with tall.mp4: of it the library makes one picture to try the encoder,
// before the percents begin.
const holdPreparing = (page: Page) =>
  page.addInitScript(() => {
    const go = new Promise<void>((resolve) => Object.assign(window, { go: resolve }));
    const { flush } = VideoEncoder.prototype;
    VideoEncoder.prototype.flush = async function () {
      await go;
      return flush.call(this);
    };
  });
const go = (page: Page) => page.evaluate(() => (window as unknown as { go: () => void }).go());

for (const name of ['tall.mp4', 'turned.mov'] as const) {
  test(`[012-AC6] [012-AC4] ${name} is prepared with its sound and published by the one whose session it is`, async ({ page, account }) => {
    const sent = countSentReels(page);
    await openReelWith(page, clip(name));
    await caption(page).fill('  my first reel ');

    await shareReel(page);

    const reel = await publishedReel(page, account!.username);
    expect(reel).toMatchObject({ author: account!.username, own: true, caption: 'my first reel', codec: 'avc', sound: 'aac', width: 180, height: 320 });
    expect(reel.video!.hasSound).toBe(true);
    expect(reel.file.length).toBeLessThanOrEqual(10 * 1024 * 1024);
    expect(sent).toEqual(['cover', 'video', 'reel']);
  });
}

test('[012-AC29] a horizontal video is published and is seen whole everywhere', async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  await openReelWith(page, clip('wide.mp4'));

  await shareReel(page);

  const reel = await publishedReel(page, account!.username);
  expect(reel.width).toBeGreaterThan(reel.height);
  // not before: publishing goes to the same address
  await onlyPostsOf(page, account!.username, 'reels');
  for (const path of ['/', `/p/${reel.id}`, '/reels']) {
    await page.goto(path);
    const video = page.getByRole('main').getByLabel(`Video by ${account!.username}`);
    // red at the left and blue at the right end of the clip, black above it
    await expect.poll(() => edges(video)).toEqual(['red', 'blue']);
    expect(await colourAt(video, 0.5, 0.08), path).toBe('0,0,0');
  }
});

test('[012-AC6] a caption that is too long is not sent', async ({ page }) => {
  const sent = countSentReels(page);
  await openReelWith(page, clip('tall.mp4'));
  await caption(page).fill('a'.repeat(2201));

  await shareReel(page);

  await expect(reelWindow(page).getByText('No more than 2,200 characters')).toBeVisible();
  await expect(caption(page)).toBeFocused();
  expect(sent).toEqual([]);
});

test('[012-AC7] Home opens with the new Reel first, without a reload', async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  await publish(page.request, { caption: 'an older post' });
  await page.goto('/messages');
  await page.evaluate(() => Object.assign(window, { sameTab: true }));
  await page.getByRole('button', { name: /^(Create post|Post)$/ }).first().click();
  await page.getByRole('button', { name: 'Create reel' }).click();
  const chooser = page.waitForEvent('filechooser');
  await inReelWindow(page, 'Select from device').click();
  await (await chooser).setFiles(clip('tall.mp4'));
  await caption(page).fill('a new reel');

  await shareReel(page);

  await expect(reelWindow(page)).toHaveCount(0, { timeout: 20_000 });
  await expect(page).toHaveURL('/');
  await expect(posts(page)).toHaveCount(2);
  await expect(posts(page).first()).toContainText('a new reel');
  expect(await page.evaluate(() => 'sameTab' in window)).toBe(true);
});

test('[012-AC8] preparing fails: it is said, nothing is sent, «Try again» publishes', async ({ page, account }) => {
  await page.addInitScript(() => {
    const { encode } = VideoEncoder.prototype;
    Object.assign(window, { broken: true });
    VideoEncoder.prototype.encode = function (...args) {
      if ('broken' in window && window.broken) throw new Error('no memory');
      return encode.apply(this, args);
    };
  });
  const sent = countSentReels(page);
  await openReelWith(page, clip('tall.mp4'));
  await caption(page).fill('kept');

  await shareReel(page);
  await expect(alert(page)).toContainText(notPrepared);
  await expect(reelVideo(page)).toBeVisible();
  await expect(caption(page)).toHaveValue('kept');
  expect(sent).toEqual([]);

  await page.evaluate(() => Object.assign(window, { broken: false }));
  await inReelWindow(page, 'Try again').click();
  await publishedReel(page, account!.username);
});

test('[012-AC8] the answer is lost: the window is locked, a repeat makes no second Reel', async ({ page, account }) => {
  // the Reel is created, but its answer does not come
  await page.route('**/api/reels', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fetch();
    await route.abort();
  }, { times: 1 });
  const sent = countSentReels(page);
  await openReelWith(page, clip('tall.mp4'));
  await caption(page).fill('once');

  await shareReel(page);
  await expect(alert(page)).toBeVisible();
  await expect(caption(page)).not.toBeEditable();
  await expect(inReelWindow(page, 'Share')).toHaveCount(0);
  await expect(inReelWindow(page, 'Another video')).toHaveCount(0);

  await inReelWindow(page, 'Try again').click();

  expect((await publishedReel(page, account!.username)).caption).toBe('once');
  expect(sent.filter((kind) => kind !== 'reel')).toEqual(['cover', 'video']);
});

test('[012-AC8] files that the server has deleted meanwhile are sent again', async ({ page, account }) => {
  await page.route('**/api/reels', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fulfill({ status: 500, json: { code: 'server_error' } });
  }, { times: 1 });
  const sent = countSentReels(page);
  await openReelWith(page, clip('tall.mp4'));
  await shareReel(page);
  await expect(alert(page)).toBeVisible();

  await page.route('**/api/reels', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fulfill({ status: 409, json: { code: 'files_missing' } });
  }, { times: 1 });
  await inReelWindow(page, 'Try again').click();

  await publishedReel(page, account!.username);
  expect(sent).toEqual(['cover', 'video', 'reel', 'reel', 'cover', 'video', 'reel']);
});

test('[012-AC2] [012-AC8] a video that the server refuses is named with the reason, everything is kept', async ({ page }) => {
  let reason = '';
  await page.route('**/api/reel-files?kind=video', (route) => route.fulfill({ status: 422, json: { code: 'video_rejected', reason } }));
  await openReelWith(page, clip('tall.mp4'));

  for (const [name, text] of [
    ['length', 'tall.mp4: the video is longer than 60 seconds'],
    ['broken', "tall.mp4: couldn't open the file"],
  ] as const) {
    reason = name;
    await shareReel(page);
    await expect(alert(page)).toHaveText(text);
    await expect(reelVideo(page)).toBeVisible();
    await expect(inReelWindow(page, 'Share')).toBeEnabled();
  }
});

test('[012-AC9] while the video is being prepared the window cannot be closed, and one Reel is made', async ({ page, account }) => {
  await holdPreparing(page);
  const sent = countSentReels(page);
  await openReelWith(page, clip('turned.mov'));

  await inReelWindow(page, 'Share').dblclick();

  await expect(preparing(page)).toBeVisible();
  await expect(inReelWindow(page, 'Close')).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.evaluate(() => history.back());
  await page.waitForTimeout(300);
  await expect(preparing(page)).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(sent).toEqual([]);

  await go(page);
  await publishedReel(page, account!.username);
  expect(sent).toEqual(['cover', 'video', 'reel']);
});

test('[012-AC9] «Cancel» while the video is being prepared: nothing is sent, everything is kept', async ({ page, account }) => {
  await holdPreparing(page);
  const sent = countSentReels(page);
  await openReelWith(page, clip('turned.mov'));
  await caption(page).fill('kept');
  await shareReel(page);
  await expect(preparing(page)).toBeVisible();

  await inReelWindow(page, 'Cancel').click();

  await expect(inReelWindow(page, 'Share')).toBeEnabled();
  await expect(alert(page)).toHaveCount(0);
  await expect(caption(page)).toHaveValue('kept');
  await go(page);
  await page.waitForTimeout(500);
  expect(sent).toEqual([]);

  await shareReel(page);
  await publishedReel(page, account!.username);
});

test('[012-AC9] «Cancel» while the video is being sent; the next time it is not prepared again', async ({ page, account }) => {
  const held: Route[] = [];
  const hold = (route: Route) => void held.push(route);
  await page.route('**/api/reel-files?kind=video', hold);
  const sent = countSentReels(page);
  await openReelWith(page, clip('tall.mp4'));
  await shareReel(page);
  await expect.poll(() => held.length).toBe(1);
  await expect(reelWindow(page).getByText('Sharing…')).toBeVisible();

  await inReelWindow(page, 'Cancel').click();
  await expect(inReelWindow(page, 'Share')).toBeEnabled();
  expect(await savedReels(page.request, account!.username)).toEqual([]);
  await page.unroute('**/api/reel-files?kind=video', hold);

  await page.evaluate(() => (VideoEncoder.prototype.encode = () => { throw new Error('prepared again'); }));
  await shareReel(page);
  await publishedReel(page, account!.username);
  expect(sent).toEqual(['cover', 'video', 'video', 'reel']);
});
