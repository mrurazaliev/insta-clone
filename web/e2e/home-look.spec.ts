import { expect, test } from './fixtures';
import { fakeFeed, madeUpPosts } from './posts';

test('[032-AC7] the feed and the row of Stories are 520 px wide, nothing scrolls sideways', async ({ page }) => {
  await fakeFeed(page, madeUpPosts(2));
  await page.goto('/');
  const row = page.getByRole('region', { name: 'Stories' });

  for (const width of [360, 520, 768, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const room = width < 768 ? width : width - 72;
    for (const part of [page.getByRole('article').first(), row]) {
      expect((await part.boundingBox())!.width, `${width}px`).toBe(Math.min(room, 520));
    }
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `${width}px`).toBeLessThanOrEqual(0);
  }
});

test('[032-AC8] the recommendations leave the screen together with the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fakeFeed(page, madeUpPosts(5));
  await page.route('**/api/recommendations', (route) => route.fulfill({ json: { people: [{ username: 'somebody', name: '', avatar: null }] } }));
  await page.goto('/');
  const block = page.getByRole('region', { name: 'Recommended for you' });
  await expect(block).toBeInViewport();
  // without the posts there is nothing to scroll
  await expect(page.getByRole('article')).toHaveCount(5);

  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 1200);

  await expect(block).not.toBeInViewport();
});

test('[032-AC6] a post that comes again in a later part is shown once', async ({ page }) => {
  const posts = madeUpPosts(14);
  await fakeFeed(page, [...posts, posts[2]!]);
  await page.goto('/');
  const cards = page.getByRole('main').getByRole('article');
  await expect(cards).toHaveCount(10);

  await cards.last().scrollIntoViewIfNeeded();

  await expect(cards).toHaveCount(14);
});
