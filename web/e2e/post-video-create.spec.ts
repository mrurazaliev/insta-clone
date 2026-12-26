import { colourAt } from './colours';
import { choose, chooseShape, createWindow, drop, inWindow, names, openCaption, openWindow, picture, strip, zoom } from './create-window';
import { expect, test, type Page } from './fixtures';
import { png, red } from './pictures';
import { clip, lasting, withoutEncoder } from './videos';

const photo = (name: string) => picture(name, png(60, 40, [[red]]));
const alert = (page: Page) => createWindow(page).getByRole('alert');
const frame = (page: Page, name: string) => createWindow(page).getByRole('group', { name, exact: true });
const icons = (page: Page) => strip(page).evaluateAll((buttons) => buttons.map((button) => button.querySelectorAll('svg').length));

test('[029-AC1] photos and videos are added together in the order they were chosen, a video has an icon', async ({ page }) => {
  await openWindow(page);
  await expect(createWindow(page).getByText('Drag photos and videos here')).toBeVisible();

  await choose(page, [photo('one.png'), clip('wide.mp4'), photo('two.png')]);
  await expect(strip(page)).toHaveCount(3);
  await drop(page, [clip('turned.mov'), photo('three.png'), clip('wide.webm')]);

  await expect(strip(page)).toHaveCount(6);
  expect(await names(page)).toEqual(['one.png', 'wide.mp4', 'two.png', 'turned.mov', 'three.png', 'wide.webm']);
  expect(await icons(page)).toEqual([0, 1, 0, 1, 0, 1]);
  await expect(alert(page)).toHaveCount(0);
});

test('[029-AC2] a video is moved and removed as a photo, it is seen whole and is not cropped', async ({ page }) => {
  await openWindow(page);
  await choose(page, [photo('one.png'), clip('wide.mp4'), photo('two.png')]);
  await expect(strip(page)).toHaveCount(3);
  await expect(zoom(page)).toBeVisible();

  await strip(page).nth(1).click();
  await expect(zoom(page)).toHaveCount(0);
  for (const shape of ['1:1', '4:5']) {
    await chooseShape(page, shape);
    // red on the left, blue on the right, black above and below
    await expect.poll(() => colourAt(frame(page, 'wide.mp4'), 0.03, 0.5)).toBe('red');
    expect(await colourAt(frame(page, 'wide.mp4'), 0.97, 0.5)).toBe('blue');
    for (const y of [0.05, 0.95]) expect(await colourAt(frame(page, 'wide.mp4'), 0.5, y)).toBe('0,0,0');
  }

  await inWindow(page, 'Move earlier').click();
  expect(await names(page)).toEqual(['wide.mp4', 'one.png', 'two.png']);
  await inWindow(page, 'Remove video').click();
  expect(await names(page)).toEqual(['one.png', 'two.png']);
  await expect(inWindow(page, 'Remove photo')).toBeVisible();
});

test('[029-AC3] a video that does not suit: its name and the reason, what was chosen stays', async ({ page }) => {
  await openWindow(page);
  await choose(page, [photo('one.png'), clip('silent.mp4')]);
  await expect(strip(page)).toHaveCount(2);
  const { buffer } = clip('wide.mp4');

  await choose(page, [
    { ...clip('wide.mp4'), name: 'cut.mp4', buffer: buffer.subarray(0, 200) },
    await lasting(61),
    { name: 'notes.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video at all') },
  ]);

  await expect(alert(page).getByRole('paragraph')).toHaveText([
    /^cut\.mp4: /,
    '61s.mp4: the video is longer than 60 seconds',
    'notes.mp4: JPEG, PNG, WebP photos and MP4, MOV, WebM videos work',
  ]);
  expect(await names(page)).toEqual(['one.png', 'silent.mp4']);
});

test('[029-AC3] a browser that cannot prepare videos says so, and photos still work', async ({ page }) => {
  await withoutEncoder(page, 'VideoEncoder');
  await openWindow(page);

  await choose(page, [clip('wide.mp4'), photo('one.png')]);

  await expect(alert(page)).toHaveText("wide.mp4: this browser can't prepare videos. Update it or choose a photo.");
  expect(await names(page)).toEqual(['one.png']);
});

test('[029-AC4] of more than 5 videos the first 5 are added, now and later, and photos all', async ({ page }) => {
  const videos = Array.from({ length: 6 }, (_, i) => ({ ...clip('silent.mp4'), name: `${i + 1}.mp4` }));
  await openWindow(page);

  await choose(page, [...videos, photo('one.png')]);

  await expect(strip(page)).toHaveCount(6);
  expect(await names(page)).toEqual(['1.mp4', '2.mp4', '3.mp4', '4.mp4', '5.mp4', 'one.png']);
  await expect(alert(page)).toHaveText('A post can have up to 5 videos. The rest were not added.');

  await choose(page, [photo('two.png')]);
  await expect(alert(page)).toHaveCount(0);
  await choose(page, [videos[5]!]);
  await expect(alert(page)).toHaveText('A post can have up to 5 videos. The rest were not added.');
  await expect(strip(page)).toHaveCount(7);
});

test('[029-AC5] a browser that cannot prepare the sound says so before the post is shared', async ({ page }) => {
  await withoutEncoder(page, 'AudioEncoder');
  await openCaption(page, [clip('silent.mp4'), clip('wide.mp4')]);

  await expect(createWindow(page).getByRole('status')).toHaveText("wide.mp4: this browser can't prepare the sound. The video will have no sound.");
  await expect(inWindow(page, 'Share')).toBeEnabled();
});
