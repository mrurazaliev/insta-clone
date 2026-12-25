import type { Route } from '@playwright/test';
import { createAccount, expect, prefer, test, visitorAddress, webUrl, type Page } from './fixtures';
import { fakeFeed, madeUpPosts } from './posts';
import { openAsking, sleepingServer, wakingText } from './sleeping-server';
import { authorNames, authors, fakeTray, hasRing, madeUpNames, own, plus, publishStory, tray } from './stories';

const failed = "Couldn't load stories";

const posts = (page: Page) => page.getByRole('main').getByRole('article');
const tryAgain = (page: Page) => tray(page).getByRole('button', { name: 'Try again' });
const showLast = (page: Page) => authors(page).last().scrollIntoViewIfNeeded();

test('[010-AC1] above the feed stands «Your story», then the authors of unseen Stories, the newest first', async ({ page, playwright }) => {
  const people = [];
  for (let i = 0; i < 3; i++) {
    const request = await playwright.request.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
    people.push({ request, name: (await createAccount(request)).username });
  }
  const [first, second, watched] = people as [(typeof people)[0], (typeof people)[0], (typeof people)[0]];
  await publishStory(first.request);
  await publishStory(second.request);
  const seen = await publishStory(watched.request);
  await publishStory(first.request);
  expect((await page.request.put(`${webUrl}/api/stories/${seen.id}/view`)).status()).toBe(204);
  await fakeFeed(page, madeUpPosts(1));

  await page.goto('/');

  // other tests publish at the same time, so these can be further on
  await expect(async () => {
    await showLast(page);
    expect(await authorNames(page)).toEqual(expect.arrayContaining([first.name, second.name]));
  }).toPass();
  const names = await authorNames(page);
  expect(names.indexOf(first.name)).toBeLessThan(names.indexOf(second.name));
  expect(names).not.toContain(watched.name);
  // «Your story» is the first of all
  await expect(tray(page).getByRole('listitem').first().getByRole('button', { name: 'Your story' })).toBeAttached();
  const { y, height } = (await tray(page).boundingBox())!;
  expect(y + height).toBeLessThanOrEqual((await posts(page).boundingBox())!.y);
});

test('[010-AC1] a circle has the first letter of the name', async ({ page, account }) => {
  await fakeTray(page, ['boris', 'vera']);
  await page.goto('/');

  await expect(authors(page)).toHaveText([/^b\s*boris$/i, /^v\s*vera$/i]);
  await expect(own(page)).toHaveText(new RegExp(`^${account!.username[0]}\\s*Your story$`, 'i'));
});

test('[010-AC2] [010-AC6] the ring stands around authors and around one\'s own active Stories only', async ({ page }) => {
  const row = await fakeTray(page, ['boris']);

  for (const theme of ['light', 'dark']) {
    await prefer(page.request, { theme });
    row.own = false;
    await page.goto('/');
    await expect(authors(page)).toHaveCount(1);
    expect(await hasRing(authors(page).first())).toBe(true);
    expect(await hasRing(own(page))).toBe(false);

    row.own = true;
    await page.reload();
    await expect(authors(page)).toHaveCount(1);
    expect(await hasRing(own(page))).toBe(true);
  }
});

test('[010-AC2] the ring of real Stories: none before publishing, there after it', async ({ page }) => {
  await page.goto('/');
  await expect(own(page)).toBeVisible();
  expect(await hasRing(own(page))).toBe(false);

  await publishStory(page.request);
  await page.reload();

  await expect(own(page)).toBeVisible();
  expect(await hasRing(own(page))).toBe(true);
});

test('[010-AC4] the next authors are asked for once at the end of the row, nobody stands there twice', async ({ page }) => {
  const names = madeUpNames(45);
  // an author who deleted their newest Story comes again with an older one
  names[25] = 'author.3';
  const row = await fakeTray(page, names);
  await page.goto('/');
  await expect(authors(page)).toHaveCount(20);
  await page.waitForTimeout(300);
  expect(row.asked).toEqual(['']);

  await showLast(page);
  await expect(authors(page)).toHaveCount(39);
  await page.waitForTimeout(300);
  expect(row.asked).toEqual(['', '20']);

  await showLast(page);
  await expect(authors(page)).toHaveCount(44);
  await showLast(page);
  await page.waitForTimeout(300);
  expect(row.asked).toEqual(['', '20', '40']);
  expect(await authorNames(page)).toEqual([...new Set(names)]);
});

test('[010-AC5] when the next authors fail, the shown ones stay, and «Try again» at the end loads them', async ({ page }) => {
  const row = await fakeTray(page, madeUpNames(25));
  await page.goto('/');
  await expect(authors(page)).toHaveCount(20);
  row.fails = true;

  await showLast(page);

  await expect(tray(page).getByText(failed)).toBeVisible();
  await expect(authors(page)).toHaveCount(20);
  const last = (await authors(page).last().boundingBox())!;
  expect((await tryAgain(page).boundingBox())!.x).toBeGreaterThan(last.x + last.width - 1);
  // it is not asked for again by itself
  await page.waitForTimeout(500);
  expect(row.asked).toEqual(['', '20']);

  row.fails = false;
  await tryAgain(page).click();
  await expect(authors(page)).toHaveCount(25);
  await expect(tray(page).getByText(failed)).toHaveCount(0);
});

test('[010-AC7] «Your story» and the plus beside it are two buttons', async ({ page }) => {
  await fakeTray(page, [], true);
  await page.goto('/');

  await expect(own(page)).toBeVisible();
  await expect(plus(page)).toBeVisible();
  await expect(plus(page)).toHaveAttribute('title', 'Create story');
});

test('[010-AC8] a row that failed leaves the feed alone, «Try again» loads it', async ({ page }) => {
  const row = await fakeTray(page, ['boris']);
  row.fails = true;
  await fakeFeed(page, madeUpPosts(2));
  await page.goto('/');

  await expect(tray(page).getByRole('alert')).toContainText(failed);
  await expect(posts(page)).toHaveCount(2);
  await expect(own(page)).toHaveCount(0);

  row.fails = false;
  await tryAgain(page).click();
  await expect(authors(page)).toHaveCount(1);
  await expect(tray(page).getByRole('alert')).toHaveCount(0);
});

test('[010-AC8] in Russian', async ({ page }) => {
  await prefer(page.request, { locale: 'ru' });
  (await fakeTray(page, [])).fails = true;
  await page.goto('/');

  await expect(tray(page).getByRole('alert')).toContainText('Не удалось загрузить Stories');
  await expect(tray(page).getByRole('button', { name: 'Повторить' })).toBeVisible();
});

const heightOf = async (page: Page) => (await tray(page).boundingBox())!.height;

test('[010-AC9] a placeholder of the same height stands there while the row loads', async ({ page }) => {
  const row = await fakeTray(page, ['boris']);
  await fakeFeed(page, madeUpPosts(1));
  const held: Route[] = [];
  const hold = (route: Route) => void held.push(route);
  await page.route('**/api/tray*', hold);
  await page.goto('/');
  await expect(posts(page)).toHaveCount(1);

  await expect(tray(page)).toHaveAttribute('aria-busy', 'true');
  await expect(tray(page).locator('line')).toHaveCount(12);
  const height = await heightOf(page);
  const { y } = (await posts(page).boundingBox())!;
  expect(height).toBeGreaterThan(60);

  await held[0]!.fallback();
  await expect(authors(page)).toHaveCount(1);
  await expect(tray(page)).toHaveAttribute('aria-busy', 'false');
  expect(await heightOf(page)).toBe(height);
  expect((await posts(page).boundingBox())!.y).toBe(y);

  // an error does not move the feed either
  await page.unroute('**/api/tray*', hold);
  row.fails = true;
  await page.reload();
  await expect(tray(page).getByRole('alert')).toBeVisible();
  expect(await heightOf(page)).toBe(height);
});

test('[010-AC9] the row waits for a sleeping server behind the placeholder, the message is said once', async ({ page }) => {
  await page.clock.install();
  await fakeFeed(page, madeUpPosts(1));
  await fakeTray(page, ['boris']);
  const server = await sleepingServer(page);
  await openAsking(page, '/');
  await expect.poll(() => server.count('GET /api/tray')).toBe(1);
  const height = await heightOf(page);

  await page.clock.fastForward(5_000);
  await expect(page.getByRole('main').getByText(wakingText)).toHaveCount(1);
  await expect(tray(page)).toHaveAttribute('aria-busy', 'true');
  expect(await heightOf(page)).toBe(height);

  await server.wake();
  await expect(authors(page)).toHaveCount(1);
  expect(await heightOf(page)).toBe(height);
});

test('[010-AC1] the row does not change under the hand when the internet returns, but on the next visit of Home', async ({ page, context }) => {
  const row = await fakeTray(page, ['boris']);
  const feed = await fakeFeed(page, madeUpPosts(1));
  await page.goto('/');
  await expect(authors(page)).toHaveCount(1);
  row.names = ['vera', 'boris'];

  await context.setOffline(true);
  await context.setOffline(false);
  await expect.poll(() => feed.asked.length).toBe(2);
  await page.waitForTimeout(300);
  expect(await authorNames(page)).toEqual(['boris']);

  await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click();
  await expect(page).toHaveURL('/explore');
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await expect.poll(() => authorNames(page)).toEqual(['vera', 'boris']);
});
