import type { Route } from '@playwright/test';
import { colourAt, edges } from './colours';
import { drop, file, picture } from './create-window';
import { expect, test, type Page } from './fixtures';
import { blue, green, ofWeight, png, red, yellow } from './pictures';
import {
  authors,
  chooseFile,
  fakeTray,
  framed,
  hasRing,
  inStoryWindow,
  openSavedPhoto,
  openStoryWindow,
  own,
  plus,
  publishStory,
  savedStories,
  storyWindow,
} from './stories';

const megabyte = 1024 * 1024;
const first = picture('first.png', png(90, 160));
const second = picture('second.png', png(90, 160, [[blue]]));
const share = (page: Page) => inStoryWindow(page, 'Share');
const alert = (page: Page) => storyWindow(page).getByRole('alert');
const question = (page: Page) => page.getByRole('alertdialog', { name: "Discard changes? If you leave, they won't be saved." });
const answer = (page: Page, name: 'Discard' | 'Cancel') => question(page).getByRole('button', { name, exact: true }).click();

test('[010-AC6] without active Stories «Your story» opens the window, the plus too', async ({ page }) => {
  await page.goto('/');

  for (const button of [own(page), plus(page)]) {
    await button.click();
    await expect(storyWindow(page)).toBeVisible();
    await expect(storyWindow(page).getByText('Drag a photo or video here')).toBeVisible();
    await expect(share(page)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(storyWindow(page)).toHaveCount(0);
    await expect(button).toBeFocused();
  }
});

test('[010-AC7] with active Stories the plus opens the window, and «Your story» does not', async ({ page }) => {
  await publishStory(page.request);
  await page.goto('/');

  await own(page).click();
  await page.waitForTimeout(300);
  await expect(storyWindow(page)).toHaveCount(0);
  // whatever it has opened is closed
  await page.goto('/');

  await plus(page).click();
  await expect(storyWindow(page)).toBeVisible();
});

// the average of red and green, as the colours of e2e/pictures.ts are mixed
const mixed = [130, 100, 50];
const near = (colour: string, expected: number[]) =>
  colour.split(',').every((part, i) => Math.abs(Number(part) - expected[i]!) <= 6);

for (const way of ['chosen', 'dropped'] as const) {
  test(`[010-AC10] a ${way} photo is seen whole, the empty place has the colour of the picture`, async ({ page, account }) => {
    const put = (photo: ReturnType<typeof picture>) => (way === 'chosen' ? chooseFile(page, photo) : drop(page, [photo], storyWindow(page)));
    await openStoryWindow(page);

    await put(picture('wide.png', png(400, 200, [[red, green]])));

    const wide = framed(page, 'wide.png');
    await expect(wide).toBeVisible();
    const { width, height } = (await wide.boundingBox())!;
    expect(width / height).toBeCloseTo(9 / 16, 2);
    // the middle has both edges of the photo
    expect(await edges(wide)).toEqual(['red', 'green']);
    expect(near(await colourAt(wide, 0.5, 0.1), mixed)).toBe(true);
    expect(near(await colourAt(wide, 0.5, 0.9), mixed)).toBe(true);

    await put(picture('tall.png', png(100, 400, [[red], [green]])));

    const tall = framed(page, 'tall.png');
    await expect(tall).toBeVisible();
    await expect(wide).toHaveCount(0);
    expect(await colourAt(tall, 0.5, 0.02)).toBe('red');
    expect(await colourAt(tall, 0.5, 0.98)).toBe('green');
    expect(near(await colourAt(tall, 0.05, 0.5), mixed)).toBe(true);
    expect(near(await colourAt(tall, 0.95, 0.5), mixed)).toBe(true);

    // the Story keeps the same colour
    await share(page).click();
    await expect(storyWindow(page)).toHaveCount(0);
    const [story] = await savedStories(page.request, account!.username);
    const saved = [1, 3, 5].map((i) => parseInt(story!.color.slice(i, i + 2), 16));
    expect(near(saved.join(','), mixed)).toBe(true);
  });
}

test('[010-AC11] a file that does not suit is named with its reason, the earlier one stays', async ({ page }) => {
  const bad = [
    [picture('a gif.jpg', Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'latin1')), 'a gif.jpg: JPEG, PNG, WebP photos and MP4, MOV, WebM videos work'],
    [picture('heavy.png', ofWeight(png(60, 40), 10 * megabyte + 1)), 'heavy.png: the photo is over 10 MB'],
    [picture('large.png', png(10_000, 5_100)), 'large.png: the photo is over 50 megapixels'],
    [picture('broken.png', png(60, 40).subarray(0, 30)), "broken.png: couldn't open the file"],
  ] as const;
  await openStoryWindow(page);
  await chooseFile(page, bad[0][0]);
  await expect(alert(page)).toHaveText(bad[0][1]);
  // the choice of a file is still there
  await expect(storyWindow(page).getByText('Drag a photo or video here')).toBeVisible();

  await chooseFile(page, picture('10 MB.png', ofWeight(png(90, 160), 10 * megabyte)));
  await expect(framed(page, '10 MB.png')).toBeVisible();
  await expect(alert(page)).toHaveCount(0);

  for (const [photo, reason] of bad) {
    await chooseFile(page, photo);
    await expect(alert(page)).toHaveText(reason);
    await expect(alert(page)).toBeInViewport({ ratio: 1 });
    await expect(framed(page, '10 MB.png')).toBeVisible();
    await expect(share(page)).toBeEnabled();
  }
});

test('[010-AC12] of several dropped files the first one is taken, and it is said', async ({ page }) => {
  await openStoryWindow(page);

  await drop(page, [first, second, picture('third.png', png(90, 160, [[green]]))], storyWindow(page));

  await expect(framed(page, 'first.png')).toBeVisible();
  await expect(storyWindow(page).getByText('A story has one photo or video. We took the first one.')).toBeVisible();
  await expect(storyWindow(page).getByRole('img')).toHaveCount(1);

  await drop(page, [second], storyWindow(page));
  await expect(framed(page, 'second.png')).toBeVisible();
  await expect(storyWindow(page).getByText(/We took the first one/)).toHaveCount(0);
});

test('[010-AC15] «Another file» puts it in the place of the first, the last choice counts', async ({ page, account }) => {
  await openStoryWindow(page);
  await chooseFile(page, first);
  await expect.poll(() => colourAt(framed(page, 'first.png'), 0.5, 0.5)).toBe('red');

  // the big one takes longer to read than the small one after it
  await chooseFile(page, picture('big.png', png(6000, 6000, [[yellow]])));
  await chooseFile(page, second);

  await expect.poll(() => colourAt(framed(page, 'second.png'), 0.5, 0.5)).toBe('blue');
  await page.waitForTimeout(1_000);
  await expect(framed(page, 'second.png')).toBeVisible();

  await share(page).click();
  await expect(storyWindow(page)).toHaveCount(0);
  const [story] = await savedStories(page.request, account!.username);
  expect(await colourAt(await openSavedPhoto(page, story!.id), 0.5, 0.5)).toBe('blue');
});

test('[010-AC16] a photo of a turned phone is upright in the window and in the Story', async ({ page, account }) => {
  await openStoryWindow(page);
  await chooseFile(page, file('turned.jpg', 'image/jpeg'));

  // it is wide: red on the left, blue on the right
  await expect.poll(() => edges(framed(page, 'turned.jpg'))).toEqual(['pure red', 'pure blue']);

  await share(page).click();
  await expect(storyWindow(page)).toHaveCount(0);
  const [story] = await savedStories(page.request, account!.username);
  const photo = await openSavedPhoto(page, story!.id);
  expect(await edges(photo)).toEqual(['pure red', 'pure blue']);
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth > img.naturalHeight)).toBe(true);
});

test('[010-AC24] [010-AC25] «Share» creates one Story, the window closes, and the ring appears without a reload', async ({ page, account }) => {
  await openStoryWindow(page);
  await page.evaluate(() => Object.assign(window, { sameTab: true }));
  await chooseFile(page, first);
  // the row that is asked for again would show the ring too: only the site may do it here
  await page.route('**/api/tray*', (route) => route.abort());

  await share(page).click();

  await expect(storyWindow(page)).toHaveCount(0);
  await expect.poll(() => hasRing(own(page))).toBe(true);
  expect(await page.evaluate(() => 'sameTab' in window)).toBe(true);
  await expect(page).toHaveURL('/');
  await expect(plus(page)).toBeFocused();
  const stories = await savedStories(page.request, account!.username);
  expect(stories).toHaveLength(1);
  expect(stories[0]!.mentions).toEqual([]);
  expect(await colourAt(await openSavedPhoto(page, stories[0]!.id), 0.5, 0.5)).toBe('red');
});

test('[010-AC25] a row that was read before the Story does not take the ring away', async ({ page }) => {
  await fakeTray(page, ['boris']);
  await page.goto('/');
  await expect(authors(page)).toHaveCount(1);
  await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click();
  await expect(page).toHaveURL('/explore');
  const held: Route[] = [];
  await page.route('**/api/tray*', (route) => void held.push(route));
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await expect.poll(() => held.length).toBe(1);
  await plus(page).click();
  await chooseFile(page, first);

  await share(page).click();
  await expect(storyWindow(page)).toHaveCount(0);
  await held[0]!.fallback();

  await page.waitForTimeout(500);
  expect(await hasRing(own(page))).toBe(true);
});

const ways = [
  ['the cross', (page: Page) => inStoryWindow(page, 'Close').click()],
  ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ['«Back»', (page: Page) => page.evaluate(() => history.back())],
] as const;

for (const [name, leave] of ways) {
  test(`[010-AC35] ${name} asks before the file is lost, an empty window closes at once`, async ({ page }) => {
    await page.goto('/explore');
    await openStoryWindow(page);
    await leave(page);
    await expect(storyWindow(page)).toHaveCount(0);
    await expect(question(page)).toHaveCount(0);

    await plus(page).click();
    await chooseFile(page, first);
    await expect(framed(page, 'first.png')).toBeVisible();
    // twice: the guard works again after «Cancel»
    for (let i = 0; i < 2; i++) {
      await leave(page);
      await expect(question(page)).toBeVisible();
      await answer(page, 'Cancel');
      await expect(question(page)).toHaveCount(0);
      await expect(framed(page, 'first.png')).toBeVisible();
      await expect(page).toHaveURL('/');
    }

    await leave(page);
    await answer(page, 'Discard');
    await expect(storyWindow(page)).toHaveCount(0);
    await expect(page).toHaveURL('/');

    // the next window is empty, and «Back» leads where it did before
    await plus(page).click();
    await expect(storyWindow(page).getByText('Drag a photo or video here')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(storyWindow(page)).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL('/explore');
  });
}

test('[010-AC36] closing the tab calls the warning of the browser, but not with an empty window', async ({ page }) => {
  const warnings: string[] = [];
  page.on('dialog', (dialog) => {
    warnings.push(dialog.type());
    void dialog.accept();
  });
  await openStoryWindow(page);
  await page.reload();
  expect(warnings).toEqual([]);

  await plus(page).click();
  await chooseFile(page, first);
  await expect(framed(page, 'first.png')).toBeVisible();
  await page.reload();
  expect(warnings).toEqual(['beforeunload']);
});

test('[010-AC10] a file dropped beside the window does not open instead of the site', async ({ page }) => {
  await openStoryWindow(page);

  await drop(page, [first], page.locator('body'));

  await expect(framed(page, 'first.png')).toBeVisible();
  await expect(page).toHaveURL('/');
});
