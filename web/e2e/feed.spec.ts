import { createAccount, expect, filesUrl, prefer, test, visitorAddress, type Page } from './fixtures';
import { captionOf, fakeFeed, madeUpPost, madeUpPosts, publish } from './posts';
import { goInside, openSite } from './sleeping-server';

const loadError = "Couldn't load. Check your connection and try again.";
const end = "You're all caught up";
const empty = 'New posts will show up here. Share the first one.';

const content = (page: Page) => page.getByRole('main');
const posts = (page: Page) => content(page).getByRole('article');
const captions = (page: Page) => posts(page).getByText(/^caption \d+$/).allInnerTexts();
const numbered = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `caption ${from + i}`);

// puts the post with this number at the top of the screen, so nothing below the next one is seen
async function scrollTo(page: Page, n: number) {
  await posts(page).nth(n - 1).evaluate((post) => post.scrollIntoView({ block: 'start' }));
  // time for the page to notice what is seen
  await page.waitForTimeout(300);
}

// a post is higher than this window
test.use({ viewport: { width: 1280, height: 600 } });

test('[005-AC36] [004-AC24] Home shows the posts of everybody, my own first, then the newest', async ({ page, playwright }) => {
  const names: string[] = [];
  // the test database keeps the posts of earlier runs
  const mark = crypto.randomUUID();
  for (const caption of ['the oldest', 'the middle', 'the newest']) {
    const request = caption === 'the middle' ? page.request : await playwright.request.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
    if (request !== page.request) names.push((await createAccount(request)).username);
    await publish(request, { caption: `${caption} of ${mark}` });
  }

  await page.goto('/');

  const own = posts(page).filter({ hasText: mark });
  // other tests publish at the same time, so these three can be further down
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(own).toHaveCount(3, { timeout: 500 });
  }).toPass();
  const shown = await own.allInnerTexts();
  expect(shown.map((text) => /the \w+/.exec(text)![0])).toEqual(['the middle', 'the newest', 'the oldest']);
  await expect(own.nth(1).getByRole('heading')).toHaveText(names[1]!);
  await expect(own.nth(2).getByRole('heading')).toHaveText(names[0]!);
});

test('[005-AC38] the next ten are asked for at the third post from the end', async ({ page }) => {
  const feed = await fakeFeed(page, madeUpPosts(25));
  await page.goto('/');
  await expect(posts(page)).toHaveCount(10);

  await scrollTo(page, 7);
  expect(feed.asked).toEqual(['']);

  await scrollTo(page, 8);
  await expect(posts(page)).toHaveCount(20);
  expect(feed.asked).toEqual(['', '990']);
  expect(await captions(page)).toEqual(numbered(1, 20));

  await scrollTo(page, 18);
  await expect(posts(page)).toHaveCount(25);
  await scrollTo(page, 25);
  expect(feed.asked).toEqual(['', '990', '980']);
});

test('[005-AC39] posts that appear and disappear meanwhile cause neither repeats nor gaps', async ({ page }) => {
  const feed = await fakeFeed(page, madeUpPosts(24));
  await page.goto('/');
  await expect(posts(page)).toHaveCount(10);

  // a new one above, the last of the shown ones and one further down are gone
  feed.posts = [madeUpPost(0), ...madeUpPosts(24).filter(({ id }) => id !== 'post-10' && id !== 'post-13')];
  await scrollTo(page, 10);
  await expect(posts(page)).toHaveCount(20);
  await scrollTo(page, 20);

  await expect(posts(page)).toHaveCount(23);
  expect(await captions(page)).toEqual(numbered(1, 24).filter((caption) => caption !== 'caption 13'));
});

test('[005-AC40] when the next part fails, the posts stay, and «Try again» loads it', async ({ page }) => {
  const feed = await fakeFeed(page, madeUpPosts(15));
  await page.goto('/');
  await expect(posts(page)).toHaveCount(10);
  feed.fails = true;

  await scrollTo(page, 10);

  await expect(content(page).getByText(loadError)).toBeVisible();
  await expect(posts(page)).toHaveCount(10);
  const { y } = (await content(page).getByText(loadError).boundingBox())!;
  const last = (await posts(page).last().boundingBox())!;
  expect(y).toBeGreaterThan(last.y + last.height - 1);
  // it is not asked for again by itself
  await page.waitForTimeout(500);
  expect(feed.asked).toEqual(['', '990']);

  feed.fails = false;
  await content(page).getByRole('button', { name: 'Try again' }).click();

  await expect(posts(page)).toHaveCount(15);
  await expect(content(page).getByText(loadError)).toHaveCount(0);
  expect(feed.asked).toEqual(['', '990', '990']);
});

test('[005-AC41] the end of the feed is said under the last post, and not before', async ({ page }) => {
  await fakeFeed(page, madeUpPosts(12));
  await page.goto('/');
  await expect(posts(page)).toHaveCount(10);
  await expect(content(page).getByText(end)).toHaveCount(0);

  await scrollTo(page, 10);

  await expect(posts(page)).toHaveCount(12);
  await expect(content(page).getByText(end)).toBeAttached();
  const { y } = (await content(page).getByText(end).boundingBox())!;
  const last = (await posts(page).last().boundingBox())!;
  expect(y).toBeGreaterThan(last.y + last.height - 1);
});

test('[005-AC42] without posts Home invites to share the first one', async ({ page }) => {
  await fakeFeed(page, []);

  for (const [locale, text] of [['en', empty], ['ru', 'Здесь появятся новые публикации. Выложите первую.']] as const) {
    await prefer(page.request, { locale });
    await page.goto('/');

    await expect(content(page).getByText(text, { exact: true })).toBeVisible();
    await expect(content(page).getByText(/caught up|посмотрели все/)).toHaveCount(0);
  }
});

test('[005-AC43] Home loads, fails and is asked for again like the other sections', async ({ page }) => {
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  const feed = await fakeFeed(page, madeUpPosts(3));
  feed.fails = true;
  await page.route('**/api/feed*', async (route) => {
    await held;
    await route.fallback();
  });
  // the opening screen stands over the first page
  await openSite(page);
  await goInside(page, '/');
  await expect(content(page).getByRole('status', { name: 'Loading' })).toBeVisible();

  answer();
  await expect(content(page).getByText(loadError)).toBeVisible();

  feed.fails = false;
  await content(page).getByRole('button', { name: 'Try again' }).click();
  await expect(posts(page)).toHaveCount(3);
});

test('[005-AC48] only the photos that are near are loaded', async ({ page }) => {
  const list = madeUpPosts(8);
  for (const n of [1, 2, 3]) list[n - 1] = madeUpPost(n, { photos: ['a', 'b', 'c', 'd'].map((name) => `${filesUrl}/files/${n}${name}`) });
  const feed = await fakeFeed(page, list);
  const photos = () => [...feed.photos].sort();

  await page.goto('/');
  await expect(posts(page)).toHaveCount(8);
  await page.waitForLoadState('networkidle');
  // the seen post: its photo and the next one; the post after it: only the first photo
  expect(photos()).toEqual(['1a', '1b', '2a']);

  await posts(page).first().getByRole('button', { name: 'Next photo' }).click();
  await expect.poll(photos).toEqual(['1a', '1b', '1c', '2a']);

  await scrollTo(page, 3);
  await page.waitForLoadState('networkidle');
  expect(photos()).toEqual(['1a', '1b', '1c', '2a', '2b', '3a', '3b', 'photo-4']);
});

test('[005-AC48] newer links do not load the same photos again', async ({ page, context }) => {
  const feed = await fakeFeed(page, madeUpPosts(3));
  await page.goto('/');
  await expect.poll(() => feed.photos.length).toBe(2);
  feed.posts = feed.posts.map((post) => ({ ...post, photos: post.photos.map((link) => `${link}-newer`) }));

  // the return of the internet refreshes the feed
  await context.setOffline(true);
  await context.setOffline(false);

  await expect.poll(() => feed.asked.length).toBe(2);
  await page.waitForTimeout(500);
  expect(feed.photos).toEqual(['photo-1', 'photo-2']);
});

test('[005-AC51] a long caption is folded in the feed and whole on the page of the post', async ({ page }) => {
  const long = 'A long story about a quiet evening by the river. '.repeat(8).trim();
  const captionsOfPosts = [long, 'one\ntwo\nthree', 'one\ntwo', 'short'];
  const list = captionsOfPosts.map((caption, i) => madeUpPost(i + 1, { caption }));
  await fakeFeed(page, list);
  await page.route('**/api/posts/post-1', (route) => route.fulfill({ json: list[0] }));
  await page.goto('/');
  await expect(posts(page)).toHaveCount(4);

  const caption = (n: number) => captionOf(posts(page).nth(n - 1));
  const more = (n: number) => posts(page).nth(n - 1).getByRole('button', { name: 'more', exact: true });
  const height = async (n: number) => (await caption(n).boundingBox())!.height;
  const line = await height(4);

  for (const n of [1, 2]) {
    expect(await height(n)).toBe(2 * line);
    await more(n).click();
    await expect(more(n)).toHaveCount(0);
    expect(await height(n)).toBeGreaterThan(2.5 * line);
  }
  await expect(more(3)).toHaveCount(0);
  await expect(more(4)).toHaveCount(0);
  expect(await height(3)).toBe(2 * line);

  await page.goto('/p/post-1');
  await expect(caption(1)).toHaveText(long);
  expect(await height(1)).toBeGreaterThan(2.5 * line);
  await expect(more(1)).toHaveCount(0);
});
