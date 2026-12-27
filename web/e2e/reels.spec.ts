import { expect, test, webUrl, type Page } from './fixtures';
import { loadError, serverError } from './panels';
import { addComment, otherPerson } from './reactions';
import { fakeReels, isPlaying, madeUpReel, playingOn, publishReel, reelItems, reelWindow, shownReel } from './reels';

const button = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true });
const inReel = (page: Page, name: string | RegExp) => shownReel(page).getByRole('button', { name });
const video = (page: Page) => shownReel(page).locator('video');
const reelsOf = (total: number) => Array.from({ length: total }, (_, i) => madeUpReel(i + 1));
// This Reel is on the screen, the list and what is in it stand still. After the comments the buttons glide back to their
// place: pressing one on its way, Playwright scrolls it to the middle of the screen, and the list goes on to the next Reel.
async function onScreen(page: Page, reel: number | string) {
  const caption = typeof reel === 'string' ? reel : `reel ${reel}`;
  await expect(shownReel(page).getByText(caption, { exact: true })).toBeInViewport({ ratio: 1 });
  const offset = () => shownReel(page).evaluate((reel) => Math.abs(reel.getBoundingClientRect().top - reel.parentElement!.getBoundingClientRect().top));
  await expect.poll(offset).toBeLessThan(1);
  await shownReel(page).evaluate(async (reel) => void (await Promise.allSettled(reel.getAnimations().map(({ finished }) => finished))));
}

async function open(page: Page, total: number) {
  const server = await fakeReels(page, reelsOf(total));
  await page.goto('/reels');
  await onScreen(page, 1);
  return server;
}

for (const size of [{ width: 360, height: 640 }, { width: 1280, height: 720 }]) {
  test(`[012-AC15] the newest Reel fills the screen (${size.width} px)`, async ({ page, account, playwright }) => {
    await page.setViewportSize(size);
    const other = await otherPerson(playwright);
    await publishReel(other.request, 'the older one');
    const { id } = await publishReel(page.request, 'the newest one');
    await addComment(other.request, id, 'nice');
    // other tests publish Reels at the same time
    await page.route('**/api/reels', async (route) => {
      const response = await route.fetch();
      const { posts } = await response.json();
      const own = posts.filter((post: { author: string }) => [account!.username, other.username].includes(post.author));
      await route.fulfill({ response, json: { posts: own, next: null } });
    });

    await page.goto('/reels');

    const reel = shownReel(page);
    await expect(reel.getByText('the newest one')).toBeVisible();
    await expect(reel.getByRole('link', { name: account!.username })).toHaveAttribute('href', `/${account!.username}`);
    await expect(inReel(page, 'Like')).toBeVisible();
    await expect(inReel(page, 'Comments: 1')).toBeVisible();
    await expect.poll(() => isPlaying(video(page))).toBe(true);
    // all that the menus leave
    expect((await reel.boundingBox())!.height).toBe(size.width < 768 ? size.height - 112 : size.height);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBe(0);

    await inReel(page, 'Like').click();
    await expect(inReel(page, 'Unlike')).toBeVisible();
    await expect.poll(async () => (await (await page.request.get(`${webUrl}/api/posts/${id}`)).json()).likes).toBe(1);

    await page.keyboard.press('ArrowDown');
    await expect(shownReel(page).getByText('the older one')).toBeVisible();
  });
}

test('[012-AC16] scrolling, arrows and keys go exactly to the next one', async ({ page }) => {
  await open(page, 4);
  await expect(button(page, 'Previous reel')).toBeHidden();

  await button(page, 'Next reel').click();
  await onScreen(page, 2);
  await page.keyboard.press('ArrowDown');
  await onScreen(page, 3);
  await page.keyboard.press('ArrowUp');
  await onScreen(page, 2);
  await button(page, 'Previous reel').click();
  await onScreen(page, 1);

  // one push of the wheel, however strong, is one Reel
  await shownReel(page).hover();
  await page.mouse.wheel(0, 500);
  await onScreen(page, 2);
  await page.waitForTimeout(500);
  await onScreen(page, 2);

  await page.keyboard.press('ArrowDown');
  await onScreen(page, 3);
  await page.keyboard.press('ArrowDown');
  await onScreen(page, 4);
  await expect(button(page, 'Next reel')).toBeHidden();
});

test('[012-AC17] only the Reel on the screen plays, in a loop; a press or the space bar stops it', async ({ page }) => {
  await open(page, 4);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  expect(await playingOn(page)).toBe(1);
  // only this one and the next one are downloaded
  await expect(reelItems(page).locator('video')).toHaveCount(2);

  await video(page).evaluate((element: HTMLVideoElement) => void (element.currentTime = 2.8));
  await expect.poll(() => video(page).evaluate((element: HTMLVideoElement) => element.currentTime)).toBeLessThan(2);
  expect(await isPlaying(video(page))).toBe(true);

  await inReel(page, 'Pause').click({ position: { x: 100, y: 100 } });
  await expect.poll(() => playingOn(page)).toBe(0);
  await inReel(page, 'Play').click({ position: { x: 100, y: 100 } });
  await expect.poll(() => playingOn(page)).toBe(1);

  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press(' ');
  await expect.poll(() => playingOn(page)).toBe(0);
  await onScreen(page, 1);

  // the next one plays although this one was stopped, and this one plays when it is back
  await page.keyboard.press('ArrowDown');
  await onScreen(page, 2);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  expect(await playingOn(page)).toBe(1);
  await page.keyboard.press('ArrowUp');
  await onScreen(page, 1);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  expect(await playingOn(page)).toBe(1);
});

test('[012-AC18] it starts without sound, and the sound stays on for the next Reels until a reload', async ({ page }) => {
  const isMuted = () => video(page).evaluate((element: HTMLVideoElement) => element.muted);
  const server = await fakeReels(page, reelsOf(3));
  server.reels[1]!.video!.hasSound = false;
  await page.goto('/reels');
  await onScreen(page, 1);
  expect(await isMuted()).toBe(true);

  await inReel(page, 'Unmute').click();
  expect(await isMuted()).toBe(false);

  await button(page, 'Next reel').click();
  await onScreen(page, 2);
  await expect(shownReel(page).getByText('No sound')).toBeVisible();
  await expect(inReel(page, /^(Mute|Unmute)$/)).toHaveCount(0);

  await button(page, 'Next reel').click();
  await onScreen(page, 3);
  await expect(inReel(page, 'Mute')).toBeVisible();
  expect(await isMuted()).toBe(false);

  await page.reload();
  await onScreen(page, 1);
  expect(await isMuted()).toBe(true);
});

test('[012-AC19] the next part comes at the last but one, nothing is repeated or missed', async ({ page }) => {
  const server = await open(page, 12);
  for (const n of [2, 3]) {
    await page.keyboard.press('ArrowDown');
    await onScreen(page, n);
  }
  expect(server.asked).toEqual(['']);
  // somebody publishes meanwhile
  server.reels = [madeUpReel(100), ...server.reels];

  for (let n = 4; n <= 12; n++) {
    await page.keyboard.press('ArrowDown');
    await onScreen(page, n);
  }

  expect(server.asked).toEqual(['', 'post-5', 'post-10']);
  await expect(reelItems(page)).toHaveCount(12);
});

test('[012-AC20] comments open above the video, and the same Reel stays after them', async ({ page }) => {
  const { id } = await publishReel(page.request, 'talk to me');
  // the real Reel stands second
  const real = await (await page.request.get(`${webUrl}/api/posts/${id}`)).json();
  const server = await fakeReels(page, [madeUpReel(1), real, madeUpReel(3)]);
  await page.unroute('http://127.0.0.1:4102/**');
  await page.goto('/reels');
  await onScreen(page, 1);
  await page.keyboard.press('ArrowDown');
  await onScreen(page, 'talk to me');

  await inReel(page, 'Comments: 0').click();
  const comments = page.getByRole('dialog', { name: 'Comments' });
  await comments.getByRole('textbox', { name: 'Add a comment' }).fill('hello there');
  // keys belong to the field now
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press(' ');
  await comments.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(comments.getByRole('listitem')).toHaveCount(1);
  await comments.getByRole('button', { name: 'Close' }).click();

  await expect(comments).toHaveCount(0);
  await onScreen(page, 'talk to me');
  await expect(inReel(page, 'Comments: 1')).toBeVisible();

  // «Back» closes them too
  await inReel(page, 'Comments: 1').click();
  await expect(comments).toBeVisible();
  await page.goBack();
  await expect(comments).toHaveCount(0);
  await expect(page).toHaveURL('/reels');
  await onScreen(page, 'talk to me');
  expect(server.asked).toEqual(['']);
});

test('[012-AC20] an unfinished comment is not lost: the cross, Escape and «Back» ask first', async ({ page }) => {
  await open(page, 3);
  await page.keyboard.press('ArrowDown');
  await onScreen(page, 2);
  await page.route('**/api/posts/post-2/comments*', (route) => route.fulfill({ json: { count: 0, comments: [], next: null } }));
  const comments = page.getByRole('dialog', { name: 'Comments' });
  const field = comments.getByRole('textbox', { name: 'Add a comment' });
  const question = page.getByRole('alertdialog', { name: /^Discard changes\?/ });
  await inReel(page, 'Comments: 0').click();
  await field.fill('not finished');

  const ways = {
    cross: () => comments.getByRole('button', { name: 'Close' }).click(),
    escape: () => page.keyboard.press('Escape'),
    back: () => page.evaluate(() => window.history.back()),
  };
  for (const close of Object.values(ways)) {
    await close();
    await expect(question).toBeVisible();
    await question.getByRole('button', { name: 'Cancel' }).click();
    await expect(question).toHaveCount(0);
    await expect(field).toHaveValue('not finished');
  }

  await ways.cross();
  await question.getByRole('button', { name: 'Discard' }).click();
  await expect(comments).toHaveCount(0);
  await expect(page).toHaveURL('/reels');
  await onScreen(page, 2);

  // nothing is left behind: they open and close without a question
  await inReel(page, 'Comments: 0').click();
  await expect(field).toHaveValue('');
  await page.goBack();
  await expect(comments).toHaveCount(0);
  await expect(question).toHaveCount(0);
  await onScreen(page, 2);
});

test('[012-AC1] a Reel is created from the section that already shows some', async ({ page }) => {
  await open(page, 2);
  await button(page, 'Create reel').click();
  await expect(reelWindow(page)).toBeVisible();
  await reelWindow(page).getByRole('button', { name: 'Close' }).click();
  await expect(reelWindow(page)).toHaveCount(0);
  await onScreen(page, 1);
});

test('[012-AC21] no Reels: the text of the section and «Create reel»', async ({ page }) => {
  await fakeReels(page);
  await page.goto('/reels');
  await expect(page.getByText('Short videos will appear here. Meanwhile, take a look at new posts.')).toBeVisible();
  await button(page, 'Create reel').click();
  await expect(reelWindow(page)).toBeVisible();
});

test('[012-AC21] the first part fails and is asked for again', async ({ page }) => {
  const server = await fakeReels(page, reelsOf(2));
  server.fails = true;
  await page.goto('/reels');
  await expect(page.getByText(loadError)).toBeVisible();
  server.fails = false;
  await button(page, 'Try again').click();
  await onScreen(page, 1);
});

test('[012-AC21] the next part fails: what is shown stays, and it can be asked for again', async ({ page }) => {
  const server = await open(page, 7);
  server.fails = true;
  for (const n of [2, 3, 4, 5]) {
    await page.keyboard.press('ArrowDown');
    await onScreen(page, n);
  }
  await page.keyboard.press('ArrowDown');
  await expect(page.getByText(loadError)).toBeInViewport();
  await page.keyboard.press('ArrowUp');
  await onScreen(page, 5);
  await page.keyboard.press('ArrowDown');

  server.fails = false;
  await button(page, 'Try again').click();
  await onScreen(page, 6);
});

test('[012-AC21] a video that cannot be loaded says so and is tried again', async ({ page }) => {
  const server = await fakeReels(page, reelsOf(2));
  server.files.expired.add('video-1');
  await page.route('**/api/posts/post-1', serverError);
  await page.goto('/reels');
  await expect(shownReel(page).getByRole('alert')).toContainText("Couldn't load the video");
  await expect(shownReel(page).getByText('reel 1')).toBeVisible();

  await page.unroute('**/api/posts/post-1');
  await page.route('**/api/posts/post-1', (route) => route.fulfill({ json: madeUpReel(1, { video: { link: 'http://127.0.0.1:4102/files/video-new', hasSound: true } }) }));
  await inReel(page, 'Try again').click();
  await expect.poll(() => isPlaying(video(page))).toBe(true);
});

test('[012-AC26] an expired link is renewed once, and the video goes on from the same moment', async ({ page }) => {
  await open(page, 1);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  let renewed = 0;
  await page.route('**/api/posts/post-1', (route) => {
    renewed++;
    return route.fulfill({ json: madeUpReel(1, { video: { link: 'http://127.0.0.1:4102/files/video-new', hasSound: true } }) });
  });

  // what a browser does when it cannot load the rest of the file
  const breakOff = () =>
    video(page).evaluate((element: HTMLVideoElement) => {
      element.pause();
      element.currentTime = 2;
      element.dispatchEvent(new Event('error'));
    });
  await breakOff();

  await expect.poll(() => isPlaying(video(page))).toBe(true);
  expect(renewed).toBe(1);
  await expect(video(page)).toHaveAttribute('src', /video-new$/);
  expect(await video(page).evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThanOrEqual(2);

  // the new one does not work either
  await breakOff();
  await expect(shownReel(page).getByRole('alert')).toContainText("Couldn't load the video");
  expect(renewed).toBe(1);
});
