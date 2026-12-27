import { expect, filesUrl, test, type Page } from './fixtures';
import { fakeFeed } from './posts';
import { bars, chooseFile, expectOpen, fakeStories, fakeTray, holdLinks, inStoryWindow, inViewer, openFromRow, openStoryWindow, own, storyWindow, viewer } from './stories';
import { clip, lasting } from './videos';

const video = (page: Page) => viewer(page).locator('video:visible');
const state = (page: Page) => video(page).evaluate(({ currentTime, paused, muted }: HTMLVideoElement) => ({ currentTime, paused, muted }));
const time = async (page: Page) => (await state(page)).currentTime;
const isPlaying = (page: Page) => expect.poll(() => time(page)).toBeGreaterThan(0.1);

// The first Stories of Boris are videos that last this many seconds, the others are photos.
async function fakeVideos(page: Page, counts: Record<string, number>, seconds: number[], own?: string) {
  const server = await fakeStories(page, counts, own);
  const [author] = Object.keys(counts);
  for (const [index, length] of seconds.entries()) {
    const { id } = Object.assign(server.stories[author!]![index]!, { kind: 'video' });
    const { buffer } = await lasting(length);
    await page.route(`**/api/stories/${id}/links`, async (route) => {
      if (server.gone.includes(id) || (server.views.includes(id) && !own)) return route.fallback();
      server.links.push(id);
      await route.fulfill({ json: { file: `${filesUrl}/files/${id}`, cover: `${filesUrl}/files/${id}-cover` } });
    });
    await page.route(`${filesUrl}/files/${id}`, async (route) => {
      server.files.push(id);
      await route.fulfill({ contentType: 'video/mp4', body: buffer });
    });
  }
  return server;
}

test('[010-AC51] [010-AC50] a video lasts as long as it is, its bar follows it, then comes the next Story', async ({ page }) => {
  await fakeVideos(page, { boris: 2 }, [7]);
  await openFromRow(page, 'boris');
  await isPlaying(page);
  await expect(video(page)).toHaveAttribute('aria-label', 'Video by boris');

  // longer than a photo is shown
  await page.waitForTimeout(3_000);
  const [bar] = await bars(page);
  expect(Math.abs(bar! - (await time(page)) / 7)).toBeLessThan(0.05);
  await expect.poll(() => time(page), { timeout: 6_000 }).toBeGreaterThan(5.5);

  await expectOpen(page, 'boris-2');
  await expect(video(page)).toHaveCount(0);
});

test('[010-AC51] after the last video the viewer closes', async ({ page }) => {
  await fakeVideos(page, { boris: 1 }, [2]);
  await openFromRow(page, 'boris');
  await isPlaying(page);
  await expect(viewer(page)).toHaveCount(0);
});

test('[010-AC52] back to a video, and back at the first one: it starts again', async ({ page }) => {
  await fakeVideos(page, { boris: 2 }, [30]);
  await openFromRow(page, 'boris');
  await expect.poll(() => time(page)).toBeGreaterThan(1.5);
  await inViewer(page, 'Previous').click();
  await expect.poll(() => time(page)).toBeLessThan(1);
  await isPlaying(page);

  await expect.poll(() => time(page)).toBeGreaterThan(1.5);
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-2');
  await inViewer(page, 'Previous').click();
  await expect.poll(() => time(page)).toBeLessThan(1);
  await isPlaying(page);
});

test('[010-AC53] the video stands still on pause, while it is held and on another tab', async ({ page }) => {
  await fakeVideos(page, { boris: 1 }, [30]);
  await openFromRow(page, 'boris');
  await isPlaying(page);

  const stands = async () => {
    await expect.poll(async () => (await state(page)).paused).toBe(true);
    const before = await time(page);
    await page.waitForTimeout(500);
    expect(await time(page)).toBe(before);
    return before;
  };
  const goesOn = (from: number) => expect.poll(() => time(page)).toBeGreaterThan(from);

  await inViewer(page, 'Pause').click();
  let stopped = await stands();
  await inViewer(page, 'Play').click();
  await goesOn(stopped);

  const { x, y, width, height } = (await video(page).boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 3);
  await page.mouse.down();
  stopped = await stands();
  await page.mouse.up();
  await goesOn(stopped);

  const hide = (hidden: boolean) =>
    page.evaluate((isHidden) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (isHidden ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  stopped = await stands();
  await hide(false);
  await goesOn(stopped);
});

test('[010-AC53] a video opened by its link waits until the splash has gone, and is not seen before', async ({ page }) => {
  const server = await fakeVideos(page, { boris: 2 }, [30]);
  const release = await holdLinks(page, 'boris-2');
  await page.goto('/stories/boris');
  await expect(video(page)).toBeVisible();
  await expect.poll(() => video(page).evaluate((element: HTMLVideoElement) => element.readyState)).toBe(4);
  await page.waitForTimeout(700);
  await expect(page.locator('.splash')).toBeVisible();
  // what does not play has no sound either
  expect(await state(page)).toMatchObject({ currentTime: 0, paused: true });
  expect(server.views).toEqual([]);

  release();
  await expect(page.locator('.splash')).toHaveCount(0);
  await isPlaying(page);
  await expect.poll(() => server.views).toEqual(['boris-1']);
});

test('[010-AC53] the video stands still under the comments and goes on after them', async ({ page }) => {
  await fakeVideos(page, { boris: 1 }, [30]);
  await openFromRow(page, 'boris');
  await isPlaying(page);
  await viewer(page).getByRole('button', { name: /comment/i }).click();

  // under the panel the viewer is hidden from `getByRole`
  const under = page.locator('video');
  await expect.poll(() => under.evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
  const stopped = await under.evaluate((element: HTMLVideoElement) => element.currentTime);
  await page.waitForTimeout(500);
  expect(await under.evaluate((element: HTMLVideoElement) => element.currentTime)).toBe(stopped);

  await page.keyboard.press('Escape');
  await expect.poll(() => time(page)).toBeGreaterThan(stopped);
});

test('[010-AC50] stickers stand above the video where the author has put them', async ({ page }) => {
  const server = await fakeVideos(page, { boris: 1 }, [30]);
  Object.assign(server.stories.boris![0]!, { mentions: [{ username: 'anna', x: 30, y: 25 }] });
  await openFromRow(page, 'boris');
  await isPlaying(page);

  const sticker = viewer(page).getByText('@anna', { exact: true });
  await expect(sticker).toBeVisible();
  const [frame, box] = [(await video(page).boundingBox())!, (await sticker.boundingBox())!];
  expect(((box.x + box.width / 2 - frame.x) / frame.width) * 100).toBeCloseTo(30, 0);
  expect(((box.y + box.height / 2 - frame.y) / frame.height) * 100).toBeCloseTo(25, 0);
  // painted later than the video, so it is not covered
  expect(await video(page).evaluate((element, other) => element.compareDocumentPosition(other!) & Node.DOCUMENT_POSITION_FOLLOWING, await sticker.elementHandle())).toBeTruthy();
});

test('[010-AC54] while the video loads, its first frame is shown and the bar waits', async ({ page }) => {
  const server = await fakeVideos(page, { boris: 1 }, [30]);
  let send = () => {};
  const held = new Promise<void>((resolve) => (send = resolve));
  await page.route(`${filesUrl}/files/boris-1`, async (route) => {
    await held;
    await route.fallback();
  });
  await openFromRow(page, 'boris');

  await expect(video(page)).toHaveAttribute('poster', `${filesUrl}/files/boris-1-cover`);
  await expect.poll(() => server.files).toContain('boris-1-cover');
  await page.waitForTimeout(700);
  expect(await bars(page)).toEqual([0]);
  expect(server.views).toEqual([]);

  send();
  await isPlaying(page);
  await expect.poll(async () => (await bars(page))[0]).toBeGreaterThan(0);
  await expect.poll(() => server.views).toEqual(['boris-1']);
});

test('[010-AC55] muted at first, then with sound for the next ones too, and muted again after a reload', async ({ page }) => {
  await fakeVideos(page, { boris: 3 }, [30, 30]);
  await openFromRow(page, 'boris');
  await isPlaying(page);
  expect((await state(page)).muted).toBe(true);

  await inViewer(page, 'Unmute').click();
  await expect.poll(async () => (await state(page)).muted).toBe(false);
  await inViewer(page, 'Next').click();
  await isPlaying(page);
  expect((await state(page)).muted).toBe(false);
  // a photo has no sound
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-3');
  await expect(inViewer(page, 'Mute')).toHaveCount(0);

  // it is remembered when the viewer is closed, but not by a reload
  await inViewer(page, 'Previous').click();
  await inViewer(page, 'Mute').click();
  await expect.poll(async () => (await state(page)).muted).toBe(true);
  await inViewer(page, 'Unmute').click();
  await page.reload();
  await fakeVideos(page, { vera: 1 }, [30]);
  await openFromRow(page, 'vera');
  await isPlaying(page);
  expect((await state(page)).muted).toBe(true);
});

test('[010-AC55] the sound stays on when the viewer is closed and opened again', async ({ page }) => {
  await fakeVideos(page, { boris: 3 }, [30, 30]);
  await openFromRow(page, 'boris');
  await isPlaying(page);
  await inViewer(page, 'Unmute').click();
  await inViewer(page, 'Close').click();
  await expect(viewer(page)).toHaveCount(0);

  // the page stays, so the choice does too
  await page.getByRole('button', { name: "boris's stories" }).click();
  await isPlaying(page);
  expect((await state(page)).muted).toBe(false);
});

const expired = { status: 403, body: 'expired' };

test('[010-AC60] [010-AC65] a video that fails before it has played is not seen: it gets a new link', async ({ page }) => {
  // the browser knows how long the video is, but its pictures do not come
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = () => new Promise(() => {});
    Object.assign(window, { letPlay: () => (HTMLMediaElement.prototype.play = play) });
  });
  const server = await fakeVideos(page, { boris: 1 }, [30]);
  await openFromRow(page, 'boris');
  await expect(viewer(page).locator('[data-state=ready]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(server.views).toEqual([]);

  await page.evaluate(() => (window as unknown as { letPlay: () => void }).letPlay());
  await video(page).evaluate((element) => element.dispatchEvent(new Event('error')));
  await isPlaying(page);
  expect(server.links).toEqual(['boris-1', 'boris-1']);
  await expect.poll(() => server.views).toEqual(['boris-1']);
});

test('[010-AC52] a browser that refuses to start a video shows «Play», and it starts the video', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      HTMLMediaElement.prototype.play = play;
      return Promise.reject(new DOMException('it saves power', 'NotAllowedError'));
    };
  });
  await fakeVideos(page, { boris: 1 }, [30]);
  await openFromRow(page, 'boris');

  await inViewer(page, 'Play').click();
  await isPlaying(page);
  await expect(inViewer(page, 'Pause')).toBeVisible();
});

test('[010-AC60] an expired link of a video is changed for a new one; when that fails too, it is said', async ({ page }) => {
  const server = await fakeVideos(page, { boris: 1 }, [30]);
  let refused = 0;
  let refusals = 2;
  await page.route(`${filesUrl}/files/boris-1`, (route) => (refused < refusals ? ((refused += 1), route.fulfill(expired)) : route.fallback()));
  await openFromRow(page, 'boris');

  await expect(viewer(page).getByRole('alert')).toContainText("Couldn't load the story");
  expect(server.links).toEqual(['boris-1', 'boris-1']);
  refusals = 0;
  await inViewer(page, 'Try again').click();
  await isPlaying(page);
});

test('[010-AC61] going on after a long pause, when the link of a watched video has expired: unavailable', async ({ page }) => {
  await fakeVideos(page, { boris: 2 }, [30]);
  await openFromRow(page, 'boris');
  await isPlaying(page);
  await inViewer(page, 'Pause').click();
  // what the browser says when it cannot get the rest of the file
  await video(page).evaluate((element) => element.dispatchEvent(new Event('error')));

  await expect(viewer(page).getByText('Story unavailable')).toBeVisible();
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-2');
});

test('[010-AC50] [010-AC54] a published video is watched from the storage, with its cover', async ({ page }) => {
  await fakeFeed(page, []);
  // it answers for the storage too, and here the real one has to
  await page.unroute(`${filesUrl}/**`);
  // nobody comes after one's own Story
  await fakeTray(page, [], true);
  await openStoryWindow(page);
  await chooseFile(page, clip('wide.mp4'));
  await inStoryWindow(page, 'Share').click();
  await expect(storyWindow(page)).toHaveCount(0, { timeout: 20_000 });

  const parts = page.waitForResponse((res) => res.request().resourceType() === 'media' && res.url().startsWith(filesUrl));
  await own(page).click();
  expect((await parts).status()).toBe(206);
  await expect(video(page)).toHaveAttribute('poster', new RegExp(`^${filesUrl}`));
  // it lasts a second
  await expect(viewer(page)).toHaveCount(0);
});
