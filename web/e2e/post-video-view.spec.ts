import { expect, filesUrl, test, webUrl, type Page } from './fixtures';
import { serverError } from './panels';
import { fakeFeed, madeUpPost, publish, type Post } from './posts';
import { otherPerson } from './reactions';
import { fakeReelFiles, isPlaying, playingOn } from './reels';
import { png } from './pictures';
import { clip } from './videos';

const posts = (page: Page) => page.getByRole('main').getByRole('article');
const video = (page: Page, n = 1) => posts(page).nth(n - 1).locator('[data-slide]:not([inert]) video');
const slides = (page: Page) => posts(page).first().getByRole('group');
// not on the slides that are closed
const button = (page: Page, name: string) => posts(page).first().locator('button:not([inert] *)').and(page.getByRole('button', { name, exact: true }));

// A post that only the page knows: 'p' is a photo, 'v' is a video, 's' is a video without sound.
const postOf = (n: number, kinds: string, changes: Partial<Post> = {}) =>
  madeUpPost(n, {
    photos: [...kinds].map((_, i) => `${filesUrl}/files/cover-${n}-${i + 1}`),
    videos: [...kinds].map((kind, i) => (kind === 'p' ? null : { link: `${filesUrl}/files/video-${n}-${i + 1}`, hasSound: kind === 'v' })),
    ...changes,
  });

// the feed first: its own answers for the storage are only photos
async function openFeed(page: Page, list: Post[]) {
  await fakeFeed(page, list);
  const files = await fakeReelFiles(page);
  await page.goto('/');
  await posts(page).first().waitFor();
  return files;
}

test('[029-AC9] [029-AC12] the open slide of the post that is seen best plays, only covers of the others are loaded', async ({ page }) => {
  const files = await openFeed(page, [postOf(1, 'vpv'), postOf(2, 'v'), postOf(3, 'p')]);

  await expect.poll(() => isPlaying(video(page))).toBe(true);
  expect(await playingOn(page)).toBe(1);
  expect(await video(page).evaluate((element: HTMLVideoElement) => element.loop)).toBe(true);
  expect(files.asked).toContain('video-1-1');
  for (const name of ['video-1-3', 'video-2-1']) expect(files.asked).not.toContain(name);

  // a photo is open: nothing plays, and the video after it is still only a cover
  await button(page, 'Next photo').click();
  await expect.poll(() => playingOn(page)).toBe(0);
  await expect.poll(() => files.asked).toContain('cover-1-3');
  expect(files.asked).not.toContain('video-1-3');
  await button(page, 'Next photo').click();
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  expect(await playingOn(page)).toBe(1);

  await posts(page).nth(1).evaluate((element) => element.scrollIntoView());
  await expect.poll(() => isPlaying(video(page, 2))).toBe(true);
  expect(await playingOn(page)).toBe(1);
});

test('[029-AC10] a press and the space stop and start it, the arrows turn the slides and keep the focus', async ({ page }) => {
  await openFeed(page, [postOf(1, 'vvp')]);
  await expect.poll(() => isPlaying(video(page))).toBe(true);

  await button(page, 'Pause').click();
  await expect.poll(() => playingOn(page)).toBe(0);
  // the button has the focus
  await page.keyboard.press('Space');
  await expect.poll(() => isPlaying(video(page))).toBe(true);

  await page.keyboard.press('ArrowRight');
  await expect(slides(page)).toBeFocused();
  await expect(slides(page)).toHaveAccessibleName('Video 2 of 3 by anna');
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  await page.keyboard.press('Space');
  await expect.poll(() => playingOn(page)).toBe(0);
  await page.keyboard.press('Space');
  await expect.poll(() => isPlaying(video(page))).toBe(true);

  await page.keyboard.press('ArrowRight');
  await expect(slides(page)).toHaveAccessibleName('Photo 3 of 3 by anna');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => isPlaying(video(page))).toBe(true);
});

test('[029-AC10] a swipe over a video turns the slide and does not stop it', async ({ page }) => {
  await openFeed(page, [postOf(1, 'vv')]);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  const { x, y, width, height } = (await video(page).boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  const at = (share: number) => [{ x: x + width * share, y: y + height / 2 }];

  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0.8) });
  for (const share of [0.6, 0.4, 0.2]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(share) });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  await expect(slides(page)).toHaveAccessibleName('Video 2 of 2 by anna');
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  await expect(button(page, 'Play')).toHaveCount(0);
});

test('[029-AC11] no sound in the feed; the page of the post has the button or says there is none', async ({ page }) => {
  const post = postOf(1, 'vsp');
  await openFeed(page, [post]);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  const isMuted = () => video(page).evaluate((element: HTMLVideoElement) => element.muted);
  expect(await isMuted()).toBe(true);
  await expect(posts(page).getByRole('button', { name: /mute/i })).toHaveCount(0);

  await page.route('**/api/posts/post-1', (route) => route.fulfill({ json: post }));
  await page.goto('/p/post-1');
  await button(page, 'Unmute').click();
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  expect(await isMuted()).toBe(false);

  await button(page, 'Next photo').click();
  await expect(slides(page).getByText('No sound', { exact: true })).toBeInViewport();
});

test('[029-AC13] an expired link is changed once and the video goes on, then an error with «Try again» on this slide', async ({ page }) => {
  await openFeed(page, [postOf(1, 'pv')]);
  await button(page, 'Next photo').click();
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  let renewed = 0;
  const renew = () => {
    renewed++;
    return postOf(1, 'pv', { videos: [null, { link: `${filesUrl}/files/video-new-${renewed}`, hasSound: true }] });
  };
  await page.route('**/api/posts/post-1', (route) => route.fulfill({ json: renew() }));
  // what a browser does when it cannot load the rest of the file
  const breakOff = () =>
    video(page).evaluate((element: HTMLVideoElement) => {
      element.pause();
      element.currentTime = 2;
      element.dispatchEvent(new Event('error'));
    });

  await breakOff();
  await expect(video(page)).toHaveAttribute('src', /video-new-1$/);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
  expect(await video(page).evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThanOrEqual(2);

  await breakOff();
  await expect(slides(page).getByRole('alert')).toContainText("Couldn't load the video");
  expect(renewed).toBe(1);
  await button(page, 'Try again').click();
  await expect.poll(() => isPlaying(video(page))).toBe(true);
});

test('[029-AC13] no new link either: the error, and the other slides work', async ({ page }) => {
  await page.route('**/api/posts/post-1', serverError);
  await fakeFeed(page, [postOf(1, 'vp')]);
  const files = await fakeReelFiles(page);
  files.expired.add('video-1-1');
  await page.goto('/');

  await expect(slides(page).getByRole('alert')).toContainText("Couldn't load the video");
  await button(page, 'Next photo').click();
  await expect(slides(page).getByRole('img', { name: 'Photo 2 of 2 by anna' })).toBeInViewport();
});

test('[029-AC14] a video first: its cover with the sign of a video in the profile, in Explore and in «Saved», and it plays on its page', async ({ page, account, playwright }) => {
  const other = await otherPerson(playwright);
  const pair = [png(300, 300), png(300, 300)];
  const first = await publish(other.request, { photos: pair, videos: [clip('tall.mp4'), null] });
  const second = await publish(other.request, { photos: pair, videos: [null, clip('tall.mp4')] });

  for (const { id } of [first, second]) expect((await page.request.put(`${webUrl}/api/posts/${id}/save`)).ok()).toBe(true);

  for (const path of [`/${other.username}`, '/search', `/${account!.username}/saved`]) {
    await page.goto(path);
    const cell = (id: string) => page.getByRole('main').locator(`a[href="/p/${id}"]`);
    await expect(cell(first.id)).toHaveAccessibleName(`Video by ${other.username}`);
    await expect(cell(first.id).locator('svg')).toHaveCount(1);
    // the tall grids of the search have the white sign of 033
    await expect(cell(first.id).locator(path === '/search' ? '[data-video]' : 'svg.lucide-clapperboard')).toHaveCount(1);
    await expect(cell(second.id).locator('svg')).toHaveCount(1);
    await expect(cell(second.id).locator('svg.lucide-images')).toHaveCount(1);
  }

  await page.goto(`${webUrl}/p/${first.id}`);
  await expect.poll(() => isPlaying(video(page))).toBe(true);
});
