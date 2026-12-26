import { expect, test, type Page } from './fixtures';
import { fakeFeed, madeUpPosts } from './posts';
import { openAsking, openAsleep, sleepingServer, unanswered, wakingText } from './sleeping-server';

const loadError = "Couldn't load. Check your connection and try again.";
const seconds = 1000;

const content = (page: Page) => page.getByRole('main');
const posts = (page: Page) => content(page).getByRole('article');
const waking = (page: Page) => content(page).getByText(wakingText, { exact: true });

test.beforeEach(({ page }) => page.clock.install());

test('[005-AC43] Home waits for a sleeping server', async ({ page }) => {
  await fakeFeed(page, madeUpPosts(3));
  const server = await openAsleep(page, '/');
  await expect.poll(() => server.count('GET /api/feed')).toBe(1);
  await expect(content(page).getByRole('status', { name: 'Loading' })).toBeVisible();

  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();

  await server.wake();
  await expect(posts(page)).toHaveCount(3);
  await expect(waking(page)).toHaveCount(0);
});

// the server falls asleep while the first ten posts are on the screen
async function askForNextPart(page: Page) {
  await fakeFeed(page, madeUpPosts(15));
  const requests = unanswered(page);
  await openAsking(page, '/');
  await expect(posts(page)).toHaveCount(10);
  // Home asks for more than the feed: an answer that comes later would show an awake server
  await expect.poll(() => requests.size).toBe(0);
  await expect(page.locator('.splash')).toHaveCount(0);
  const server = await sleepingServer(page);
  await posts(page).last().scrollIntoViewIfNeeded();
  await expect.poll(() => server.count('GET /api/feed')).toBe(1);
  return server;
}

test('[005-AC74] while the server wakes up, the posts stay and the message is under them', async ({ page }) => {
  const server = await askForNextPart(page);
  await expect(waking(page)).toHaveCount(0);

  await page.clock.fastForward(5 * seconds);

  await expect(waking(page)).toBeVisible();
  await expect(posts(page)).toHaveCount(10);
  const last = (await posts(page).last().boundingBox())!;
  expect((await waking(page).boundingBox())!.y).toBeGreaterThan(last.y + last.height - 1);

  await server.wake();
  await expect(posts(page)).toHaveCount(15);
  await expect(waking(page)).toHaveCount(0);
});

test('[005-AC74] after 90 seconds the error is under the posts', async ({ page }) => {
  await askForNextPart(page);
  await page.clock.fastForward(80 * seconds);
  await page.waitForTimeout(500);
  await expect(waking(page)).toBeVisible();

  await page.clock.fastForward(10 * seconds);

  await expect(content(page).getByText(loadError)).toBeVisible();
  await expect(content(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(posts(page)).toHaveCount(10);
});
