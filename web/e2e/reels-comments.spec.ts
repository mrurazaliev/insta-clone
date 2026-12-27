import type { Locator } from '@playwright/test';
import { expect, test, type Page } from './fixtures';
import { fakeReels, isPlaying, madeUpReel, openReels, shownReel } from './reels';

const box = async (place: Locator) => (await place.boundingBox())!;
const video = (page: Page) => shownReel(page).locator('video');
const comments = (page: Page) => page.getByRole('dialog', { name: 'Comments' });
const opener = (page: Page) => shownReel(page).getByRole('button', { name: 'Comments: 30' });
const field = (page: Page) => comments(page).getByRole('textbox', { name: 'Add a comment' });
const question = (page: Page) => page.getByRole('alertdialog', { name: /^Discard changes\?/ });

const comment = (n: number) => ({ id: `comment-${n}`, author: 'boris', authorAvatar: null, text: `words ${n}`, createdAt: '2026-12-01T10:00:00.000Z', mayDelete: false, likes: 0, liked: false, answers: 0, parentId: null });

async function open(page: Page, width: number, height = 800) {
  await page.setViewportSize({ width, height });
  await fakeReels(page, [madeUpReel(1, { comments: 30 }), madeUpReel(2)]);
  const sent: string[] = [];
  await page.route('**/api/posts/post-1/comments*', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { count: 30, comments: Array.from({ length: 30 }, (_, i) => comment(i + 1)), next: null } });
    const { text } = route.request().postDataJSON();
    sent.push(text);
    return route.fulfill({ status: 201, json: { ...comment(99), text, mayDelete: true } });
  });
  await openReels(page);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  await opener(page).click();
  await expect(comments(page).getByText('words 1', { exact: true })).toBeVisible();
  // the panel has come to its place
  await expect.poll(() => comments(page).evaluate((element) => element.getAnimations().length)).toBe(0);
  return sent;
}

for (const [width, height] of [[1024, 700], [1440, 900]] as const) {
  test(`[038-AC5] the comments are a card beside the video, which goes on (${width} px)`, async ({ page }) => {
    await open(page, width, height);
    const card = await box(comments(page));
    await expect.poll(async () => { const film = await box(video(page)); return film.x + film.width; }).toBeLessThan(card.x);
    const film = await box(video(page));
    expect(film.x).toBeGreaterThanOrEqual(72);
    expect(film.width / film.height).toBeCloseTo(9 / 16, 2);
    const like = await box(shownReel(page).getByRole('button', { name: 'Like' }));
    expect(like.x + like.width).toBeLessThanOrEqual(card.x);
    expect(card.x + card.width).toBeLessThanOrEqual(width);
    expect(await isPlaying(video(page))).toBe(true);

    // the cross at the left, the title in the middle
    const [cross, title] = [await box(comments(page).getByRole('button', { name: 'Close' })), await box(comments(page).getByRole('heading', { name: 'Comments', exact: true }))];
    expect(cross.x - card.x).toBeLessThan(20);
    expect(title.x + title.width / 2).toBeCloseTo(card.x + card.width / 2, 0);

    // only the list scrolls
    const before = await box(field(page));
    await comments(page).getByText('words 30', { exact: true }).scrollIntoViewIfNeeded();
    expect(await box(field(page))).toEqual(before);
  });
}

test('[038-AC5] an emoji goes where the text is written, Enter sends', async ({ page }) => {
  const sent = await open(page, 1280);
  await field(page).fill('by the sea');
  await field(page).press('Home');
  await comments(page).getByRole('button', { name: 'Add emoji' }).click();
  await page.getByRole('button', { name: '🌊' }).click();
  await expect(field(page)).toHaveValue('🌊by the sea');
  await expect(field(page)).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(field(page)).toHaveValue('');
  expect(sent).toEqual(['🌊by the sea']);
});

for (const [width, height] of [[375, 667], [900, 800]] as const) {
  test(`[038-AC6] the comments come from below (${width} px)`, async ({ page }) => {
    await open(page, width, height);
    const panel = await box(comments(page));
    expect(panel.y + panel.height).toBeCloseTo(height, 0);
    expect(panel.y).toBeGreaterThan(height * 0.2);
    await expect(field(page)).toBeInViewport({ ratio: 1 });
    await comments(page).getByText('words 30', { exact: true }).scrollIntoViewIfNeeded();
    await expect(field(page)).toBeInViewport({ ratio: 1 });
    if (width === 375) for (const name of ['Close', 'Add emoji']) expect((await box(comments(page).getByRole('button', { name }))).height, name).toBeGreaterThanOrEqual(44);

    const ways = {
      cross: () => comments(page).getByRole('button', { name: 'Close' }).click(),
      back: () => page.goBack(),
      escape: () => page.keyboard.press('Escape'),
      above: () => page.mouse.click(width / 2, 60),
    };
    for (const [name, close] of Object.entries(ways)) {
      await close();
      await expect(comments(page), name).toHaveCount(0);
      await expect(opener(page), name).toBeFocused();
      await expect(page).toHaveURL('/reels');
      await opener(page).click();
      await expect(comments(page)).toBeVisible();
    }
  });
}

for (const width of [375, 1280]) {
  test(`[038-AC7] an unfinished comment keeps the Reel and is asked about (${width} px)`, async ({ page }) => {
    await open(page, width);
    await field(page).fill('not finished');
    if (width === 1280) {
      // beside the video the page works too, but the Reel stays
      await page.mouse.move(400, 300);
      await page.mouse.wheel(0, 600);
      await shownReel(page).getByRole('button', { name: 'Pause' }).click();
      for (const key of ['ArrowDown', 'PageDown', 'End']) {
        await page.keyboard.press(key);
        // as long as a smooth scroll takes
        await page.waitForTimeout(700);
        await expect(opener(page), key).toBeInViewport({ ratio: 1 });
      }
      await expect(shownReel(page).getByRole('button', { name: 'Play' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Next reel' })).toBeHidden();
    }
    // the same field at another width
    await page.setViewportSize({ width: width === 375 ? 1280 : 375, height: 800 });
    await expect(field(page)).toHaveValue('not finished');

    await page.keyboard.press('Escape');
    await question(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(field(page)).toHaveValue('not finished');
    await comments(page).getByRole('button', { name: 'Close' }).click();
    await question(page).getByRole('button', { name: 'Discard' }).click();
    await expect(comments(page)).toHaveCount(0);
    await expect(opener(page)).toBeVisible();
  });
}

test('[038-AC12] with less motion the panel and the menu are there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 1280);
  await expect(comments(page)).toHaveCSS('animation-name', 'none');
  await comments(page).getByRole('button', { name: 'Close' }).click();
  await shownReel(page).getByRole('button', { name: 'Post options' }).click();
  await expect(page.getByRole('menu')).toHaveCSS('animation-name', 'none');
});
