import { closeSync, ftruncateSync, openSync, writeSync } from 'node:fs';
import type { Route } from '@playwright/test';
import { colourAt, edges } from './colours';
import { drop, picture, type Picture } from './create-window';
import { expect, test, webUrl, type Page } from './fixtures';
import { png } from './pictures';
import { framed, inStoryWindow, openStoryWindow, savedStories, storyWindow } from './stories';
import { clip, lasting, savedVideo, show } from './videos';

const maxWeight = 10 * 1024 * 1024;
const noVideo = "This browser can't prepare videos. Update it or choose a photo.";
const noSound = "This browser can't prepare the sound. The story will have no sound.";
const notPrepared = "Couldn't prepare the video. Try again or choose another one.";
const photo = picture('red.png', png(90, 160));

const alert = (page: Page) => storyWindow(page).getByRole('alert');
const video = (page: Page) => storyWindow(page).locator('video');
const preparing = (page: Page) => storyWindow(page).getByText(/^Preparing video… \d+%$/);
const share = (page: Page) => inStoryWindow(page, 'Share').click();

// a file of the test or a path on the disk
async function choose(page: Page, file: Picture | string) {
  const chooser = page.waitForEvent('filechooser');
  await storyWindow(page).getByRole('button', { name: /^(Select from device|Another file)$/ }).click();
  await (await chooser).setFiles(file);
}

async function openWith(page: Page, file: Picture) {
  await openStoryWindow(page);
  await choose(page, file);
  await expect(video(page)).toBeVisible();
  await expect.poll(() => video(page).evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(2);
}

async function published(page: Page, author: string) {
  await expect(storyWindow(page)).toHaveCount(0, { timeout: 20_000 });
  const stories = await savedStories(page.request, author);
  expect(stories).toHaveLength(1);
  return stories[0]!;
}

function countSent(page: Page) {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/api\/(story-files|stories)/.test(request.url())) sent.push(new URL(request.url()).searchParams.get('kind') ?? 'story');
  });
  return sent;
}

// What browsers of other people cannot do. It has to be said before the page opens.
const without = (page: Page, kind: 'VideoEncoder' | 'AudioEncoder') =>
  page.addInitScript((name) => {
    const encoder = window[name as 'VideoEncoder'];
    encoder.isConfigSupported = async (config) => ({ supported: false, config });
  }, kind);

// Preparing stands still until `window.go()`.
const holdPreparing = (page: Page) =>
  page.addInitScript(() => {
    const go = new Promise<void>((resolve) => Object.assign(window, { go: resolve }));
    const { flush } = VideoEncoder.prototype;
    VideoEncoder.prototype.flush = async function () {
      await go;
      return flush.call(this);
    };
  });

for (const [how, name] of [['chosen', 'wide.mp4'], ['dropped', 'wide.webm']] as const) {
  test(`[010-AC10] a ${how} video is seen whole and plays, the empty place has the colour of its first frame`, async ({ page }) => {
    await openStoryWindow(page);
    if (how === 'chosen') await choose(page, clip(name));
    else await drop(page, [clip(name)], storyWindow(page));

    await expect(video(page)).toBeVisible();
    await expect.poll(() => edges(video(page))).toEqual(['red', 'blue']);
    const colour = (await colourAt(video(page), 0.5, 0.1)).split(',').map(Number);
    expect(Math.abs(colour[0]! - 130) + Math.abs(colour[1]! - 60) + Math.abs(colour[2]! - 130)).toBeLessThan(40);
    // it starts by itself, without sound
    await expect.poll(() => video(page).evaluate((element: HTMLVideoElement) => element.muted && !element.paused && element.currentTime > 0)).toBe(true);
  });
}

test('[010-AC11] a video that does not suit is named with its reason, the earlier file stays', async ({ page }, info) => {
  // 200 MB is the most; the rest of the file is empty
  const heavy = info.outputPath('heavy.mp4');
  const disk = openSync(heavy, 'w');
  writeSync(disk, clip('silent.mp4').buffer);
  ftruncateSync(disk, 200 * 1024 * 1024 + 1);
  closeSync(disk);
  const { buffer } = clip('wide.mp4');
  await openWith(page, clip('silent.mp4'));

  for (const [file, text] of [
    [heavy, 'heavy.mp4: the video is over 200 MB'],
    [await lasting(61), '61s.mp4: the video is longer than 60 seconds'],
    [{ name: 'cut.mp4', mimeType: 'video/mp4', buffer: buffer.subarray(0, buffer.length / 3) }, "cut.mp4: couldn't open the file"],
    [{ name: 'sound.avi', mimeType: 'video/x-msvideo', buffer: Buffer.from('RIFF1234AVI LIST') }, 'sound.avi: JPEG, PNG, WebP photos and MP4, MOV, WebM videos work'],
  ] as const) {
    await choose(page, file);
    await expect(alert(page)).toHaveText(text);
    await expect(video(page)).toBeVisible();
  }

  // 60 full seconds
  await choose(page, await lasting(60.9));
  await expect(alert(page)).toHaveCount(0);
  await expect.poll(() => video(page).evaluate((element: HTMLVideoElement) => element.duration)).toBeCloseTo(60.9, 1);
});

test('[010-AC13] a browser that cannot make such a video says so, and publishes a photo', async ({ page, account }) => {
  await without(page, 'VideoEncoder');
  await openStoryWindow(page);

  await choose(page, clip('wide.mp4'));
  await expect(alert(page)).toHaveText(noVideo);
  await expect(video(page)).toHaveCount(0);

  await choose(page, photo);
  await expect(framed(page, 'red.png')).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
  await share(page);
  await published(page, account!.username);
});

test('[010-AC14] a browser that cannot make the sound says so before publishing, the video goes without it', async ({ page, account }) => {
  await without(page, 'AudioEncoder');
  await openWith(page, clip('silent.mp4'));
  await expect(storyWindow(page).getByText(noSound)).toHaveCount(0);

  await choose(page, clip('wide.mp4'));
  await expect(storyWindow(page).getByText(noSound)).toBeVisible();
  await share(page);

  const story = await published(page, account!.username);
  const saved = await savedVideo(page.request, story.id);
  expect([saved.codec, saved.sound]).toEqual(['avc', null]);
});

test('[010-AC16] a video of a turned phone is upright in the window and in the Story', async ({ page, account }) => {
  await openWith(page, clip('turned.mov'));
  const ends = async (place: ReturnType<typeof video>) => [await colourAt(place, 0.5, 0.2), await colourAt(place, 0.5, 0.8)];
  await expect.poll(() => ends(video(page))).toEqual(['red', 'blue']);

  await share(page);

  const story = await published(page, account!.username);
  const saved = await savedVideo(page.request, story.id);
  expect(saved.height).toBeGreaterThan(saved.width);
  expect(await ends(await show(page, 'video', saved.buffer))).toEqual(['red', 'blue']);
  const cover = await (await page.request.get(saved.cover)).body();
  expect(await ends(await show(page, 'img', cover))).toEqual(['red', 'blue']);
});

for (const [name, width, height] of [['wide.mp4', 720, 404], ['turned.mov', 180, 320], ['wide.webm', 320, 180]] as const) {
  test(`[010-AC26] ${name} is prepared: H.264 with sound, not larger than needed`, async ({ page, account }) => {
    await openWith(page, clip(name));

    await share(page);

    const story = await published(page, account!.username);
    expect(story).toMatchObject({ kind: 'video' });
    const saved = await savedVideo(page.request, story.id);
    expect([saved.codec, saved.sound, saved.width, saved.height]).toEqual(['avc', 'aac', width, height]);
    expect(saved.seconds).toBeGreaterThan(0.9);
    expect(saved.seconds).toBeLessThan(1.2);
    expect(saved.buffer.length).toBeLessThanOrEqual(maxWeight);
    expect(saved.buffer.includes('secret place')).toBe(false);
  });
}

test('[010-AC26] the longest video fits, and the percents grow', async ({ page, account }) => {
  await openWith(page, await lasting(60.9));
  await storyWindow(page).evaluate((element) => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const percent = /Preparing video… (\d+)%/.exec(element.textContent!)?.[1];
      if (percent && Number(percent) !== seen.at(-1)) seen.push(Number(percent));
    }).observe(element, { subtree: true, childList: true, characterData: true });
  });

  await share(page);

  const story = await published(page, account!.username);
  expect((await savedVideo(page.request, story.id)).seconds).toBeCloseTo(60.9, 1);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen.length).toBeGreaterThan(3);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(seen.at(-1)).toBeLessThanOrEqual(100);
});

test('[010-AC26] a result over 10 MB is made again with a lower quality', async ({ page, account }) => {
  // the first encoder adds empty megabytes to every picture, as a browser that does not keep to the size
  await page.addInitScript(() => {
    const [Encoder, bitrates] = [VideoEncoder, [] as number[]];
    let extra = 12;
    Object.assign(window, { bitrates });
    window.VideoEncoder = class extends Encoder {
      constructor({ output, error }: VideoEncoderInit) {
        super({
          error,
          output: (chunk, metadata) => {
            if (extra <= 0) return output(chunk, metadata);
            extra -= 2;
            const filler = 2 * 1024 * 1024;
            const data = new Uint8Array(chunk.byteLength + filler + 4);
            chunk.copyTo(data);
            // a piece of H.264 that means nothing: its length and its kind
            new DataView(data.buffer).setUint32(chunk.byteLength, filler);
            data.fill(0xff, chunk.byteLength + 4);
            data[chunk.byteLength + 4] = 12;
            output(new EncodedVideoChunk({ type: chunk.type, timestamp: chunk.timestamp, duration: chunk.duration ?? undefined, data }), metadata);
          },
        });
      }
      override configure(config: VideoEncoderConfig) {
        bitrates.push(config.bitrate!);
        super.configure(config);
      }
    };
  });
  const sent = countSent(page);
  await openWith(page, clip('silent.mp4'));

  await share(page);

  const story = await published(page, account!.username);
  expect((await savedVideo(page.request, story.id)).buffer.length).toBeLessThan(maxWeight);
  const bitrates = await page.evaluate(() => (window as unknown as { bitrates: number[] }).bitrates);
  expect(bitrates.at(-1)).toBeLessThan(bitrates[0]!);
  expect(sent.sort()).toEqual(['photo', 'story', 'video']);
});

test('[010-AC27] preparing fails: it is said, nothing is sent, «Try again» publishes', async ({ page, account }) => {
  await page.addInitScript(() => {
    const { encode } = VideoEncoder.prototype;
    Object.assign(window, { broken: true });
    VideoEncoder.prototype.encode = function (...args) {
      if ('broken' in window && window.broken) throw new Error('no memory');
      return encode.apply(this, args);
    };
  });
  const sent = countSent(page);
  await openWith(page, clip('wide.mp4'));

  await share(page);
  await expect(alert(page)).toContainText(notPrepared);
  await expect(video(page)).toBeVisible();
  await expect(inStoryWindow(page, 'Share')).toBeEnabled();
  await expect(inStoryWindow(page, 'Another file')).toBeEnabled();
  expect(sent).toEqual([]);

  await page.evaluate(() => Object.assign(window, { broken: false }));
  await inStoryWindow(page, 'Try again').click();
  await published(page, account!.username);
});

test('[010-AC28] while the video is being prepared the window cannot be closed, and one Story is made', async ({ page, account }) => {
  await holdPreparing(page);
  const sent = countSent(page);
  await openWith(page, clip('wide.mp4'));

  await inStoryWindow(page, 'Share').dblclick();

  await expect(preparing(page)).toBeVisible();
  await expect(inStoryWindow(page, 'Close')).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.evaluate(() => history.back());
  await page.waitForTimeout(300);
  await expect(preparing(page)).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(sent).toEqual([]);

  await page.evaluate(() => (window as unknown as { go: () => void }).go());
  await published(page, account!.username);
  expect(sent.sort()).toEqual(['photo', 'story', 'video']);
});

test('[010-AC29] «Cancel» while the video is being prepared: nothing is sent, everything is kept', async ({ page, account }) => {
  await holdPreparing(page);
  const sent = countSent(page);
  await openWith(page, clip('wide.mp4'));
  await share(page);
  await expect(preparing(page)).toBeVisible();

  await inStoryWindow(page, 'Cancel').click();

  await expect(inStoryWindow(page, 'Share')).toBeEnabled();
  await expect(preparing(page)).toHaveCount(0);
  await expect(alert(page)).toHaveCount(0);
  await expect(video(page)).toBeVisible();
  await page.evaluate(() => (window as unknown as { go: () => void }).go());
  await page.waitForTimeout(500);
  expect(sent).toEqual([]);

  await share(page);
  await published(page, account!.username);
});

test('[010-AC29] «Cancel» while the video is being sent; the next time it is not prepared again', async ({ page, account }) => {
  const held: Route[] = [];
  const hold = (route: Route) => void held.push(route);
  await page.route('**/api/story-files?kind=video', hold);
  const sent = countSent(page);
  await openWith(page, clip('wide.mp4'));
  await share(page);
  await expect.poll(() => held.length).toBe(1);
  await expect(storyWindow(page).getByText('Sharing…')).toBeVisible();

  await inStoryWindow(page, 'Cancel').click();
  await expect(inStoryWindow(page, 'Share')).toBeEnabled();
  expect(sent).not.toContain('story');
  await page.unroute('**/api/story-files?kind=video', hold);

  await page.evaluate(() => (VideoEncoder.prototype.encode = () => { throw new Error('prepared again'); }));
  await share(page);
  await published(page, account!.username);
  expect(sent.filter((kind) => kind === 'photo')).toHaveLength(1);
});

test('[010-AC40] a video over 10 MB sent past the window gets its answer through the site', async ({ page }) => {
  const res = await page.request.post(`${webUrl}/api/story-files?kind=video`, {
    headers: { 'Content-Type': 'application/octet-stream' },
    data: Buffer.concat([clip('silent.mp4').buffer, Buffer.alloc(maxWeight)]),
  });

  expect(res.status()).toBe(422);
  expect(await res.json()).toMatchObject({ code: 'video_rejected', reason: 'weight' });
});

test('[010-AC45] a video that the server refuses is named with the reason, everything is kept', async ({ page }) => {
  let reason = '';
  await page.route('**/api/story-files?kind=video', (route) => route.fulfill({ status: 422, json: { code: 'video_rejected', reason } }));
  await openWith(page, clip('wide.mp4'));

  for (const [name, text] of [
    ['length', 'wide.mp4: the video is longer than 60 seconds'],
    ['broken', "wide.mp4: couldn't open the file"],
  ] as const) {
    reason = name;
    await share(page);
    await expect(alert(page)).toHaveText(text);
    await expect(video(page)).toBeVisible();
    await expect(inStoryWindow(page, 'Share')).toBeEnabled();
  }
});
