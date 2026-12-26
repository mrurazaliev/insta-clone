import { closeSync, ftruncateSync, openSync, writeSync } from 'node:fs';
import { colourAt } from './colours';
import { createWindow, drop } from './create-window';
import { expect, test, type Page } from './fixtures';
import { chooseVideo, coverSlider, inReelWindow, openReelWindow, openReelWith, publishedReel, reelCover, reelVideo, reelWindow, shareReel } from './reels';
import { clip, lasting, show } from './videos';

const noVideo = "This browser can't prepare videos. Update it or open the site in another one.";
const noSound = "This browser can't prepare the sound. The reel will have no sound.";

const alert = (page: Page) => reelWindow(page).getByRole('alert');
const sound = (page: Page) => reelWindow(page).getByRole('checkbox', { name: 'With sound' });
const middle = (place: ReturnType<typeof reelCover>) => colourAt(place, 0.5, 0.5);

// What browsers of other people cannot do. It has to be said before the page opens.
const without = (page: Page, kind: 'VideoEncoder' | 'AudioEncoder') =>
  page.addInitScript((name) => {
    const encoder = window[name as 'VideoEncoder'];
    encoder.isConfigSupported = async (config) => ({ supported: false, config });
  }, kind);

for (const how of ['chosen', 'dropped'] as const) {
  test(`[012-AC1] from the window of a new post: a ${how} video is seen and plays`, async ({ page }) => {
    await openReelWindow(page);
    await expect(createWindow(page)).toHaveCount(0);

    if (how === 'chosen') await chooseVideo(page, clip('tall.mp4'));
    else await drop(page, [clip('tall.mp4'), clip('wide.mp4')], reelWindow(page));

    await expect(reelVideo(page)).toBeVisible();
    await expect.poll(() => reelVideo(page).evaluate((video: HTMLVideoElement) => video.muted && !video.paused && video.currentTime > 0)).toBe(true);
    await expect(reelWindow(page).getByText('A reel has one video. We took the first one.')).toHaveCount(how === 'dropped' ? 1 : 0);
  });
}

test('[012-AC1] a post that is being made is not lost: the button is not there', async ({ page }) => {
  await openReelWindow(page);
  await page.keyboard.press('Escape');
  await expect(reelWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/');
  // one step back leaves no window behind
  await expect(createWindow(page)).toHaveCount(0);
});

test('[012-AC2] a file that does not suit is named with the reason, the earlier one stays', async ({ page }, info) => {
  // 200 MB is the most; the rest of the file is empty
  const heavy = info.outputPath('heavy.mp4');
  const disk = openSync(heavy, 'w');
  writeSync(disk, clip('tall.mp4').buffer);
  ftruncateSync(disk, 200 * 1024 * 1024 + 1);
  closeSync(disk);
  const { buffer } = clip('tall.mp4');
  await openReelWith(page, clip('tall.mp4'));

  for (const [file, text] of [
    [heavy, 'heavy.mp4: the video is over 200 MB'],
    [clip('wide.mp4'), 'wide.mp4: the video has to be vertical'],
    [await lasting(61), '61s.mp4: the video is longer than 60 seconds'],
    [{ name: 'cut.mp4', mimeType: 'video/mp4', buffer: buffer.subarray(0, 500) }, "cut.mp4: couldn't open the file"],
    [{ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('\x89PNG\r\n\x1a\n and more', 'latin1') }, 'photo.png: MP4, MOV and WebM videos work'],
  ] as const) {
    await chooseVideo(page, file);
    await expect(alert(page)).toHaveText(text);
    await expect(reelVideo(page)).toHaveAccessibleName('tall.mp4');
  }

  await chooseVideo(page, clip('turned.mov'));
  await expect(alert(page)).toHaveCount(0);
  await expect(reelVideo(page)).toHaveAccessibleName('turned.mov');
});

test('[012-AC2] a browser that cannot make such a video says so', async ({ page }) => {
  await without(page, 'VideoEncoder');
  await openReelWindow(page);

  await chooseVideo(page, clip('tall.mp4'));

  await expect(alert(page)).toHaveText(noVideo);
  await expect(reelVideo(page)).toHaveCount(0);
});

test('[012-AC3] the cover is the first frame until the slider is moved', async ({ page, account }) => {
  await openReelWith(page, clip('tall.mp4'));
  await expect.poll(() => middle(reelCover(page))).toBe('red');

  await shareReel(page);

  const { cover } = await publishedReel(page, account!.username);
  expect(await middle(await show(page, 'img', cover))).toBe('red');
});

test('[012-AC3] the slider chooses the frame with the mouse and with the keys', async ({ page, account }) => {
  await openReelWith(page, clip('tall.mp4'));
  const { x, y, width, height } = (await coverSlider(page).boundingBox())!;

  await page.mouse.click(x + width / 2, y + height / 2);
  await expect.poll(() => middle(reelCover(page))).toBe('green');
  await page.keyboard.press('End');
  await expect.poll(() => middle(reelCover(page))).toBe('blue');
  await page.keyboard.press('Home');
  await expect.poll(() => middle(reelCover(page))).toBe('red');
  await coverSlider(page).fill('1.5');
  await expect(coverSlider(page)).toHaveAttribute('aria-valuetext', '1.5 s');
  await expect.poll(() => middle(reelCover(page))).toBe('green');

  await shareReel(page);

  const { cover, height: saved } = await publishedReel(page, account!.username);
  expect(await middle(await show(page, 'img', cover))).toBe('green');
  expect(saved).toBe(320);
});

test('[012-AC3] another video starts with its own first frame', async ({ page }) => {
  await openReelWith(page, clip('tall.mp4'));
  await coverSlider(page).fill('2.5');
  await expect.poll(() => middle(reelCover(page))).toBe('blue');

  await chooseVideo(page, clip('turned.mov'));

  await expect(coverSlider(page)).toHaveValue('0');
  await expect.poll(() => colourAt(reelCover(page), 0.5, 0.2)).toBe('red');
});

test('[012-AC4] the sound that was switched off is not in the file', async ({ page, account }) => {
  await openReelWith(page, clip('tall.mp4'));
  await expect(sound(page)).toBeChecked();

  await sound(page).uncheck();
  await shareReel(page);

  const reel = await publishedReel(page, account!.username);
  expect([reel.codec, reel.sound, reel.video!.hasSound]).toEqual(['avc', null, false]);
});

test('[012-AC5] a browser that cannot make the sound says so before publishing', async ({ page, account }) => {
  await without(page, 'AudioEncoder');
  await openReelWith(page, clip('tall.mp4'));

  await expect(reelWindow(page).getByText(noSound)).toBeVisible();
  await expect(sound(page)).toHaveCount(0);
  await shareReel(page);

  expect((await publishedReel(page, account!.username)).sound).toBeNull();
});

test('[012-AC10] closing asks first, and «Discard» leaves nothing', async ({ page }) => {
  await openReelWith(page, clip('tall.mp4'));

  for (const close of [() => inReelWindow(page, 'Close').click(), () => page.keyboard.press('Escape'), () => page.goBack()]) {
    await close();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(reelVideo(page)).toBeVisible();
  }
  // the tab is closed or reloaded: the browser asks
  const asked = page.waitForEvent('dialog');
  void page.reload().catch(() => {});
  const dialog = await asked;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();

  await inReelWindow(page, 'Close').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click();
  await expect(reelWindow(page)).toHaveCount(0);
});
