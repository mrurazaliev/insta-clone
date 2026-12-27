import type { Locator } from '@playwright/test';
import { expect, test, webUrl, type Page } from './fixtures';
import { otherPerson } from './reactions';
import { fakeReelFiles, fakeReels, isPlaying, madeUpReel, publishReel, shownReel } from './reels';

const box = async (place: Locator) => (await place.boundingBox())!;
const button = (page: Page, name: string) => shownReel(page).getByRole('button', { name, exact: true });
const author = (page: Page, username = 'anna') => shownReel(page).getByRole('link', { name: username });
const video = (page: Page) => shownReel(page).locator('video');
const column = ['Like', 'Comments: 0', 'Repost', 'Send in a chat', 'Save', 'Post options'];
const long = 'A very long caption about the sea and a dog that does not want to go home. '.repeat(20);

async function open(page: Page, width: number, changes = {}) {
  await page.setViewportSize({ width, height: 800 });
  await fakeReels(page, [madeUpReel(1, changes), madeUpReel(2)]);
  await page.goto('/reels');
  await expect.poll(() => isPlaying(video(page))).toBe(true);
}

test('[038-AC1] on a wide screen everything but the sound stands beside the video', async ({ page }) => {
  await open(page, 1440);
  const film = await box(video(page));
  expect(film.width / film.height).toBeCloseTo(9 / 16, 2);
  expect(film.y).toBeGreaterThan(0);

  // the column: one under another, at the right
  const boxes = await Promise.all(column.map((name) => box(button(page, name))));
  for (const [i, { x, y }] of boxes.entries()) {
    expect(x).toBeGreaterThanOrEqual(film.x + film.width);
    if (i) expect(y).toBeGreaterThan(boxes[i - 1]!.y);
  }
  const [who, sound] = [await box(author(page)), await box(button(page, 'Unmute'))];
  expect(who.x + who.width).toBeLessThanOrEqual(film.x);
  expect(who.y).toBeGreaterThan(film.y + film.height / 2);
  expect(sound.x).toBeGreaterThan(film.x + film.width / 2);
  expect(sound.x + sound.width).toBeLessThan(film.x + film.width);
  expect(sound.y).toBeGreaterThan(film.y + film.height - 80);

  const next = await box(page.getByRole('button', { name: 'Next reel' }));
  expect(next.x + next.width).toBeGreaterThan(1440 - 40);
});

test('[038-AC1] between 768 and 1280 px nothing lies on the column or goes over the edge', async ({ page }) => {
  await open(page, 768);
  for (const [width, height] of [[768, 1024], [768, 800], [1024, 1366], [1279, 700]] as const) {
    await page.setViewportSize({ width, height });
    const film = await box(video(page));
    const like = await box(button(page, 'Like'));
    const next = await box(page.getByRole('button', { name: 'Next reel' }));
    expect(film.width / film.height, `${width}`).toBeCloseTo(9 / 16, 2);
    expect(like.x, `${width}`).toBeGreaterThanOrEqual(film.x + film.width);
    expect(next.x, `${width}`).toBeGreaterThanOrEqual(like.x + like.width);
    expect(next.x + next.width, `${width}`).toBeLessThanOrEqual(width);
    // the author is on the video here
    expect((await box(author(page))).x, `${width}`).toBeGreaterThanOrEqual(film.x);
  }
});

test('[038-AC2] [012-AC29] on a phone the video takes the whole width, a horizontal one is seen whole', async ({ page }) => {
  await open(page, 375);
  expect((await box(video(page))).width).toBe(375);
  await expect(video(page)).toHaveCSS('object-fit', 'contain');
  const boxes = await Promise.all(column.map((name) => box(button(page, name))));
  for (const { x, width, height } of boxes) {
    expect(x).toBeGreaterThan(375 / 2);
    expect(x + width).toBeLessThanOrEqual(375);
    expect(height).toBeGreaterThanOrEqual(44);
  }
  // the words do not go under the buttons
  const who = await box(author(page));
  expect(who.x + who.width).toBeLessThanOrEqual(boxes[0]!.x);
  await expect(page.getByRole('button', { name: 'Next reel' })).toBeHidden();
  // the sound is above, away from the column and from «Create reel»
  const [sound, create] = [await box(button(page, 'Unmute')), await box(page.getByRole('button', { name: 'Create reel' }))];
  expect(sound.y + sound.height).toBeLessThan(boxes[0]!.y);
  expect(create.x + create.width).toBeLessThan(sound.x);
});

for (const width of [375, 1440]) {
  test(`[038-AC3] a long caption unfolds inside its place (${width} px)`, async ({ page }) => {
    await open(page, width, { caption: long, isAi: true, isEdited: true });
    const before = await box(video(page));
    await expect(shownReel(page).getByText('Edited', { exact: true })).toBeInViewport({ ratio: 1 });

    await button(page, 'more').click();

    expect(await box(video(page))).toEqual(before);
    const text = shownReel(page).getByText(/^A very long caption/);
    const place = text.locator('..');
    expect(await place.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    expect((await box(place)).y).toBeGreaterThan(0);
    await expect(shownReel(page).getByText('Edited', { exact: true })).toBeInViewport({ ratio: 1 });
  });
}

test('[038-AC4] «Follow» beside the author, the video goes on', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const { id } = await publishReel(anna.request, 'by the sea');
  const real = await (await page.request.get(`${webUrl}/api/posts/${id}`)).json();
  await fakeReels(page, [real, madeUpReel(2, { own: true })]);
  await page.unroute('http://127.0.0.1:4102/**');
  await page.goto('/reels');
  await expect.poll(() => isPlaying(video(page))).toBe(true);

  await page.route('**/api/profiles/*/follow', (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable' } }));
  await button(page, 'Follow').click();
  await expect(shownReel(page).getByRole('alert')).toBeVisible();
  await page.unroute('**/api/profiles/*/follow');
  await button(page, 'Follow').click();

  await expect(button(page, 'Follow')).toHaveCount(0);
  expect(await isPlaying(video(page))).toBe(true);
  expect((await (await page.request.get(`${webUrl}/api/profiles/${anna.username}`)).json()).followed).toBe(true);

  // my own has none
  await fakeReelFiles(page);
  await page.keyboard.press('ArrowDown');
  await expect(shownReel(page).getByText('reel 2')).toBeVisible();
  await expect(button(page, 'Follow')).toHaveCount(0);
});

test('[038-AC1] on a pause a circle with a triangle stands in the middle of the video', async ({ page }) => {
  await open(page, 1440);
  await video(page).locator('../..').getByRole('button', { name: 'Pause' }).click();
  const mark = button(page, 'Play').locator('span');
  const [circle, film] = [await box(mark), await box(video(page))];
  expect(circle.width).toBe(circle.height);
  expect(circle.x + circle.width / 2).toBeCloseTo(film.x + film.width / 2, 0);
  expect(circle.y + circle.height / 2).toBeCloseTo(film.y + film.height / 2, 0);
});
