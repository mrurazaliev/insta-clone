import { expect, test, webUrl, type Page } from './fixtures';
import { fakeFeed, madeUpPost, onlyPostsOf, publish } from './posts';
import { otherPerson } from './reactions';
import { fakeReelFiles, isPlaying, madeUpReel, playingOn, publishReel, shownReel } from './reels';

const cards = (page: Page) => page.getByRole('main').getByRole('article');
const card = (page: Page, text: string) => cards(page).filter({ hasText: text });

test('[012-AC22] Reels of those I follow and mine stand among the posts by date', async ({ page, account, playwright }) => {
  const other = await otherPerson(playwright);
  await page.request.put(`${webUrl}/api/profiles/${other.username}/follow`);
  await publish(page.request, { caption: 'my post' });
  await publishReel(other.request, 'their reel');
  await publishReel(page.request, 'my reel');
  await page.goto('/');

  await expect(card(page, 'my reel')).toBeVisible();
  const texts = await cards(page).allInnerTexts();
  const places = ['my reel', 'their reel', 'my post'].map((text) => texts.findIndex((card) => card.includes(text)));
  expect(places[0]).toBeGreaterThanOrEqual(0);
  expect(places).toEqual([...places].sort((a, b) => a - b));
  await expect(card(page, 'my reel').locator('video')).toHaveAccessibleName(`Video by ${account!.username}`);
});

test('[012-AC22] in the feed only the video that is seen best plays, without sound', async ({ page }) => {
  await fakeFeed(page, [madeUpReel(1), madeUpReel(2), madeUpPost(3), madeUpReel(4)]);
  // after the feed: its own answers for the storage are only photos
  const files = await fakeReelFiles(page);
  await page.goto('/');
  const video = (n: number) => cards(page).nth(n - 1).locator('video');

  await expect.poll(() => isPlaying(video(1))).toBe(true);
  expect(await playingOn(page)).toBe(1);
  expect(await video(1).evaluate((element: HTMLVideoElement) => element.muted)).toBe(true);
  await expect(cards(page).first().getByRole('button', { name: /mute/i })).toHaveCount(0);
  const frame = (await video(1).boundingBox())!;
  expect(frame.width / frame.height).toBeCloseTo(4 / 5, 2);
  // the videos that nobody has reached are not downloaded
  expect(files.asked).not.toContain('video-4');

  await cards(page).nth(1).getByRole('button', { name: 'Pause' }).scrollIntoViewIfNeeded();
  await cards(page).nth(1).evaluate((element) => element.scrollIntoView());
  await expect.poll(() => isPlaying(video(2))).toBe(true);
  expect(await playingOn(page)).toBe(1);

  await cards(page).nth(1).getByRole('button', { name: 'Pause' }).click();
  await expect.poll(() => playingOn(page)).toBe(0);
});

test('[012-AC23] in the grid it is a cover with the sign of a video, and it is counted', async ({ page, account }) => {
  await publish(page.request);
  const { id } = await publishReel(page.request);
  await page.goto(`/${account!.username}`);

  const cover = page.getByRole('main').getByRole('link', { name: `Video by ${account!.username}` });
  await expect(cover).toHaveAttribute('href', `/p/${id}`);
  await expect(cover.locator('svg')).toHaveCount(1);
  await expect.poll(() => cover.getByRole('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const photo = page.getByRole('main').getByRole('link', { name: /^Photo 1 of 1/ });
  await expect(photo.locator('svg')).toHaveCount(0);
  await expect(page.getByRole('main').getByText('posts', { exact: true }).locator('..')).toHaveText('2 posts');

  await cover.click();
  await expect(page).toHaveURL(`/p/${id}`);
});

test('[012-AC24] the page of a Reel plays it, with its caption, likes, comments and sound', async ({ page, playwright }) => {
  const other = await otherPerson(playwright);
  const { id } = await publishReel(other.request, 'look at this');
  await page.goto(`/p/${id}`);

  const video = page.locator('video');
  await expect.poll(() => isPlaying(video)).toBe(true);
  await expect(page.getByText('look at this')).toBeVisible();
  await page.getByRole('button', { name: 'Unmute' }).click();
  expect(await video.evaluate((element: HTMLVideoElement) => element.muted)).toBe(false);
  await page.getByRole('button', { name: 'Like', exact: true }).click();
  await expect(page.getByText('Likes: 1', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Add a comment' }).fill('lovely');
  await page.getByRole('region').getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Comments: 1' }).getByText('lovely')).toBeVisible();
});

test('[012-AC24] a Reel opened from the feed plays in the window, and the one below it stops', async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  const { id } = await publishReel(page.request, 'look at this');
  await page.goto('/');
  const below = card(page, 'look at this').first().locator('video');
  await expect.poll(() => isPlaying(below)).toBe(true);

  await card(page, 'look at this').getByRole('link', { name: 'Comments: 0' }).click();

  const window = page.getByRole('dialog', { name: 'Post' });
  await expect(page).toHaveURL(new RegExp(`/p/${id}`));
  await expect.poll(() => isPlaying(window.locator('video'))).toBe(true);
  await expect.poll(() => playingOn(page)).toBe(1);
  await expect(window.getByRole('button', { name: 'Unmute' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(window).toHaveCount(0);
  await expect.poll(() => isPlaying(below)).toBe(true);
});

test('[012-AC25] the author changes the caption and deletes the Reel, in the feed and in the section', async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  await page.route('**/api/reels', async (route) => {
    const response = await route.fetch();
    const { posts } = await response.json();
    await route.fulfill({ response, json: { posts: posts.filter((post: { own: boolean }) => post.own), next: null } });
  });
  const { id } = await publishReel(page.request, 'the first words');
  await page.goto('/reels');

  await shownReel(page).getByRole('button', { name: 'Post options' }).click();
  await page.getByRole('menuitem', { name: 'Edit caption' }).click();
  await page.getByRole('textbox', { name: 'Caption' }).fill('better words');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(shownReel(page).getByText('better words')).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await expect(card(page, 'better words')).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Reels' }).click();
  await shownReel(page).getByRole('button', { name: 'Post options' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByText('Short videos will appear here.')).toBeVisible();
  expect((await page.request.get(`${webUrl}/api/posts/${id}`)).status()).toBe(404);
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await expect(page.getByText(/^New posts will show up here/)).toBeVisible();
});

test('[012-AC26] an expired link is renewed on the page of the Reel', async ({ page }) => {
  const { id } = await publishReel(page.request);
  const { link } = (await (await page.request.get(`${webUrl}/api/posts/${id}`)).json()).video;
  let refused = 0;
  await page.route((url) => url.pathname === new URL(link).pathname, (route) => {
    if (refused) return route.fallback();
    refused++;
    return route.fulfill({ status: 403 });
  });
  await page.goto(`/p/${id}`);
  await expect.poll(() => isPlaying(page.locator('video'))).toBe(true);
  expect(refused).toBe(1);
});
