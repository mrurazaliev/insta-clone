import { expect, filesUrl, test, type Page } from './fixtures';
import { loadError } from './discovery';
import { fakeComments, like, unlike } from './reactions';
import { fakeReels, inReel, isPlaying, madeUpReel, madeUpReels, onlyReelsOf, openReel, pageButton, playingVideo, publishReel, reelWindow, videoState } from './reels';

const caption = (page: Page, n: number) => openReel(page).getByText(`reel ${n}`, { exact: true });
const expectReel = (page: Page, n: number) => expect(caption(page, n)).toBeVisible();
const next = (page: Page) => pageButton(page, 'Next reel');
const previous = (page: Page) => pageButton(page, 'Previous reel');
const commentsWindow = (page: Page) => page.getByRole('dialog', { name: 'Reel by anna' });
const failed = "Couldn't load the video";

for (const [width, height, bars] of [[360, 740, 112], [1280, 800, 0]] as const) {
  test(`[012-AC15] the newest Reel fills the screen, ${width} px`, async ({ page, account }) => {
    const { username } = account!;
    await publishReel(page.request, 'the first one');
    await publishReel(page.request, 'the newest one');
    await onlyReelsOf(page, username);
    await page.setViewportSize({ width, height });
    await page.goto('/reels');

    await expect(openReel(page)).toHaveCount(1);
    await expect(openReel(page).getByText('the newest one')).toBeVisible();
    await expect(playingVideo(page)).toHaveAttribute('aria-label', `Video by ${username}`);
    await isPlaying(page);
    await expect(openReel(page).getByRole('link', { name: username })).toHaveAttribute('href', `/${username}`);
    await expect(like(page)).toBeVisible();
    await expect(inReel(page, 'Comments: 0')).toBeVisible();

    const box = (await openReel(page).boundingBox())!;
    expect(Math.round(box.height)).toBe(height - bars);
    // the page itself has nothing to scroll
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
  });
}

test('[012-AC16] scrolling, arrows and keys go to the next one, never further', async ({ page }) => {
  await fakeReels(page, madeUpReels(4));
  await page.goto('/reels');
  await expectReel(page, 1);
  await expect(previous(page)).toBeDisabled();

  await next(page).click();
  await expectReel(page, 2);
  await page.keyboard.press('ArrowDown');
  await expectReel(page, 3);
  await page.keyboard.press('ArrowUp');
  await expectReel(page, 2);
  await previous(page).click();
  await expectReel(page, 1);

  // it stops exactly at the edge of a Reel
  await openReel(page).hover();
  await page.mouse.wheel(0, 500);
  await expectReel(page, 2);
  const top = async () => Math.round((await openReel(page).boundingBox())!.y);
  await expect.poll(top).toBe(0);
  await expectReel(page, 2);

  await next(page).click();
  await expectReel(page, 3);
  await next(page).click();
  await expectReel(page, 4);
  await expect(next(page)).toBeDisabled();
});

test('[012-AC17] only the Reel on the screen plays, over and over', async ({ page }) => {
  const server = await fakeReels(page, madeUpReels(5), 2);
  await page.goto('/reels');
  await isPlaying(page);
  expect((await videoState(page)).loop).toBe(true);
  // the next one waits, the others are not loaded at all
  await expect.poll(() => server.videos).toEqual(['video-1', 'video-2']);
  const playing = () => page.locator('main video').evaluateAll((all) => (all as HTMLVideoElement[]).filter((video) => !video.paused).length);
  expect(await playing()).toBe(1);

  await expect.poll(async () => (await videoState(page)).currentTime).toBeGreaterThan(1.5);
  await expect.poll(async () => (await videoState(page)).currentTime).toBeLessThan(1);

  await page.keyboard.press('ArrowDown');
  await expectReel(page, 2);
  await isPlaying(page);
  expect(await playing()).toBe(1);
  await expect.poll(() => server.videos).toEqual(['video-1', 'video-2', 'video-3']);
});

test('[012-AC17] a press on the video or the space bar stops it and lets it go on', async ({ page }) => {
  await fakeReels(page, madeUpReels(2));
  await page.goto('/reels');
  await isPlaying(page);
  const isPaused = () => expect.poll(async () => (await videoState(page)).paused).toBe(true);

  await page.keyboard.press('Space');
  await isPaused();
  await page.keyboard.press('Space');
  await isPlaying(page);

  const box = (await playingVideo(page).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
  await isPaused();
  await expect(inReel(page, 'Play')).toBeVisible();
  // the button has the focus now: one press of the space bar is still one change
  await page.keyboard.press('Space');
  await isPlaying(page);

  // the next one does not inherit the pause
  await page.keyboard.press('Space');
  await isPaused();
  await page.keyboard.press('ArrowDown');
  await expectReel(page, 2);
  await isPlaying(page);

  // on another button the space bar presses that button
  await like(page).focus();
  await page.keyboard.press('Space');
  await expect(unlike(page)).toBeVisible();
  await isPlaying(page);
});

test('[012-AC18] silent at first, the sound stays on for the next Reels until a reload', async ({ page }) => {
  await fakeReels(page, [madeUpReel(1), madeUpReel(2), madeUpReel(3, { video: { link: `${filesUrl}/files/video-3`, hasSound: false } })]);
  await page.goto('/reels');
  await isPlaying(page);
  expect((await videoState(page)).muted).toBe(true);

  await inReel(page, 'Unmute').click();
  expect((await videoState(page)).muted).toBe(false);
  await next(page).click();
  await expectReel(page, 2);
  await isPlaying(page);
  expect((await videoState(page)).muted).toBe(false);
  await expect(inReel(page, 'Mute')).toBeVisible();

  await next(page).click();
  await expectReel(page, 3);
  await expect(openReel(page).getByText('No sound', { exact: true })).toBeVisible();
  await expect(openReel(page).getByRole('button', { name: /mute/i })).toHaveCount(0);

  await page.reload();
  await isPlaying(page);
  expect((await videoState(page)).muted).toBe(true);
});

test('[012-AC19] the next part comes at the last but one, without repeats and gaps', async ({ page }) => {
  const server = await fakeReels(page, madeUpReels(12));
  await page.goto('/reels');
  for (let n = 1; n <= 12; n++) {
    await expectReel(page, n);
    if (n === 3) expect(server.asked).toEqual(['']);
    // somebody publishes meanwhile
    if (n === 4) server.posts = [madeUpReel(0), ...server.posts];
    if (n < 12) await next(page).click();
  }
  expect(server.asked).toEqual(['', '5', '10']);
  await expect(page.locator('main article')).toHaveCount(12);
});

test('[012-AC20] comments open above the video, and the same Reel stays', async ({ page }) => {
  await fakeReels(page, madeUpReels(3).map((reel) => ({ ...reel, comments: 2 })));
  await fakeComments(page, 2);
  await page.goto('/reels');
  await next(page).click();
  await expectReel(page, 2);

  await inReel(page, 'Comments: 2').click();
  await expect(commentsWindow(page).getByRole('listitem')).toHaveCount(2);
  // the keys belong to the window now
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(commentsWindow(page)).toHaveCount(0);
  await expectReel(page, 2);
  await expect(inReel(page, 'Comments: 2')).toBeFocused();

  await inReel(page, 'Comments: 2').click();
  await expect(commentsWindow(page)).toBeVisible();
  await page.goBack();
  await expect(commentsWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/reels');
  await expectReel(page, 2);
});

test('[012-AC20] a new comment and a like change the numbers of the Reel', async ({ page, account }) => {
  await publishReel(page.request, 'mine');
  await onlyReelsOf(page, account!.username);
  await page.goto('/reels');
  await inReel(page, 'Comments: 0').click();
  const window = page.getByRole('dialog', { name: `Reel by ${account!.username}` });
  await window.getByRole('textbox', { name: 'Add a comment' }).fill('well done');
  await window.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(window.getByRole('listitem')).toHaveText(/well done/);
  await window.getByRole('button', { name: 'Close' }).click();

  await expect(inReel(page, 'Comments: 1')).toBeVisible();
  await like(page).click();
  await expect(openReel(page).getByText('Likes: 1', { exact: true })).toBeAttached();
  await page.reload();
  await expect(unlike(page)).toBeVisible();
  await expect(inReel(page, 'Comments: 1')).toBeVisible();
});

test('[012-AC21] [012-AC1] no Reels: the text of the section and «Create reel»', async ({ page }) => {
  await fakeReels(page, []);
  await page.goto('/reels');
  await expect(page.getByText('Short videos will appear here. Meanwhile, take a look at new posts.')).toBeVisible();
  await pageButton(page, 'Create reel').click();
  await expect(reelWindow(page)).toBeVisible();
});

test('[012-AC1] «Create reel» is there when there are Reels too', async ({ page }) => {
  await fakeReels(page, madeUpReels(1));
  await page.goto('/reels');
  await expectReel(page, 1);
  await pageButton(page, 'Create reel').click();
  await expect(reelWindow(page)).toBeVisible();
});

test('[012-AC21] a part that fails is said with a repeat, what is shown stays', async ({ page }) => {
  const server = await fakeReels(page, madeUpReels(7));
  server.fails = true;
  await page.goto('/reels');
  await expect(page.getByText(loadError)).toBeVisible();
  server.fails = false;
  await pageButton(page, 'Try again').click();
  await expectReel(page, 1);

  server.fails = true;
  for (let n = 1; n < 5; n++) {
    await next(page).click();
    await expectReel(page, n + 1);
  }
  await isPlaying(page);
  await next(page).click();
  await expect(page.getByText(loadError)).toBeInViewport();
  await previous(page).click();
  await expectReel(page, 5);

  await next(page).click();
  server.fails = false;
  await pageButton(page, 'Try again').click();
  await expectReel(page, 6);
  await isPlaying(page);
});

test('[012-AC21] a video that fails is said with a repeat, one can go on', async ({ page }) => {
  const server = await fakeReels(page, madeUpReels(2));
  server.expired.add('video-1');
  await page.route('**/api/posts/post-1', (route) => route.fulfill({ json: madeUpReel(1) }));
  await page.goto('/reels');
  await expect(openReel(page).getByRole('alert')).toContainText(failed);
  await expectReel(page, 1);

  await next(page).click();
  await expectReel(page, 2);
  await isPlaying(page);
  await previous(page).click();
  await expect(openReel(page).getByRole('alert')).toContainText(failed);

  server.expired.clear();
  await inReel(page, 'Try again').click();
  await isPlaying(page);
});

test('[012-AC26] an expired link is renewed once, nobody notices', async ({ page }) => {
  const server = await fakeReels(page, madeUpReels(1));
  server.expired.add('video-1');
  let asked = 0;
  await page.route('**/api/posts/post-1', (route) => {
    asked += 1;
    return route.fulfill({ json: madeUpReel(1, { video: { link: `${filesUrl}/files/video-1?new`, hasSound: true } }) });
  });
  await page.goto('/reels');
  await isPlaying(page);
  expect(asked).toBe(1);
  await expect(openReel(page).getByRole('alert')).toHaveCount(0);
});

test('[012-AC26] a link that expires while the video plays: it goes on from the same place', async ({ page }) => {
  await fakeReels(page, madeUpReels(1));
  await page.route('**/api/posts/post-1', (route) =>
    route.fulfill({ json: madeUpReel(1, { video: { link: `${filesUrl}/files/video-1?new`, hasSound: true } }) }),
  );
  await page.goto('/reels');
  await expect.poll(async () => (await videoState(page)).currentTime).toBeGreaterThan(2);
  // what the browser says when the storage refuses the rest of the file
  await playingVideo(page).dispatchEvent('error');
  await expect(playingVideo(page)).toHaveAttribute('src', /\?new$/);
  await expect.poll(async () => (await videoState(page)).currentTime).toBeGreaterThan(2);
  expect((await videoState(page)).currentTime).toBeLessThan(6);
  await isPlaying(page);
});
