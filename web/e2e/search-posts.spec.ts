import { randomUUID } from 'node:crypto';
import { fakeExplore, fakeSearch, loadError, madeUpPeople, main, people, photos, searchField } from './discovery';
import { createAccount, expect, filesUrl, test, webUrl, type Page } from './fixtures';
import { png } from './pictures';
import { publish } from './posts';

const nothing = (page: Page) => main(page).getByText('Nothing found.');

// Answers the search of posts with so many of them. The test can make it fail.
async function fakePosts(page: Page, total: number) {
  const server = { asked: [] as string[], fails: false };
  await page.route('**/api/search/posts*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    server.asked.push(`${query.get('text')} ${query.get('after') ?? ''}`);
    if (server.fails) return route.fulfill({ status: 500, json: { code: 'server_error' } });
    const from = Number(query.get('after') ?? 0);
    const posts = Array.from({ length: Math.min(12, total - from) }, (_, i) => ({
      id: `found-${from + i + 1}`,
      author: 'anna',
      photo: `${filesUrl}/files/found-${from + i + 1}`,
      photos: 1,
      alt: '',
      isVideo: false,
    }));
    return route.fulfill({ json: { posts, next: from + 12 < total ? String(from + 12) : null } });
  });
  await page.route(`${filesUrl}/**`, (route) => route.fulfill({ contentType: 'image/png', body: png(8, 8) }));
  return server;
}

test('[032-AC10] [032-AC13] a post is found by a word of its caption, opens, and «Back» returns the search', async ({ page, request }) => {
  const word = `sunset${randomUUID().slice(0, 8)}`;
  const { username } = await createAccount(request);
  const { id } = await publish(request, { caption: `a quiet ${word} by the sea` });
  await page.goto('/search');

  await searchField(page).fill(word.toUpperCase());
  await expect(photos(page)).toHaveCount(1);
  await expect(main(page).getByRole('img', { name: username })).toBeVisible();
  await expect(nothing(page)).toBeHidden();
  await photos(page).click();
  await expect(page).toHaveURL(`${webUrl}/p/${id}`);

  await page.goBack();
  await expect(searchField(page)).toHaveValue(word.toUpperCase());
  await expect(photos(page)).toHaveCount(1);
});

test('[032-AC10] people stand above the posts, and the next parts load by themselves', async ({ page }) => {
  await fakeSearch(page, { people: madeUpPeople(2), more: false });
  const server = await fakePosts(page, 14);
  await page.goto('/search');
  await searchField(page).fill('sea');

  await expect(people(page)).toHaveCount(2);
  await expect(photos(page).nth(11)).toBeAttached();
  expect((await people(page).last().boundingBox())!.y).toBeLessThan((await photos(page).first().boundingBox())!.y);
  await photos(page).nth(11).scrollIntoViewIfNeeded();
  await expect(photos(page)).toHaveCount(14);
  expect(server.asked).toEqual(['sea ', 'sea 12']);
});

test('[032-AC12] one half that failed says so and does not take away the other', async ({ page }) => {
  const forPeople = await fakeSearch(page, { people: madeUpPeople(2), more: false });
  const forPosts = await fakePosts(page, 3);
  const retry = main(page).getByRole('button', { name: 'Try again' });
  await page.goto('/search');

  forPosts.fails = true;
  await searchField(page).fill('first');
  await expect(main(page).getByText(loadError)).toHaveCount(1);
  await expect(people(page)).toHaveCount(2);
  forPosts.fails = false;
  await retry.click();
  await expect(photos(page)).toHaveCount(3);

  forPeople.fails = true;
  await searchField(page).fill('second');
  await expect(main(page).getByText(loadError)).toHaveCount(1);
  await expect(photos(page)).toHaveCount(3);
  forPeople.fails = false;
  // the photos stay while the people are asked for again
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/api/search?*', async (route) => {
    await held;
    await route.fallback();
  });
  await retry.click();
  await expect(main(page).getByText(loadError)).toHaveCount(0);
  await expect(photos(page)).toHaveCount(3);
  answer();
  await expect(people(page)).toHaveCount(2);
});

test('[032-AC12] when neither people nor posts are found, it is said once', async ({ page }) => {
  await fakeSearch(page, { people: [], more: false });
  await page.goto('/search');
  await searchField(page).fill('nobody');
  await expect(nothing(page)).toHaveCount(1);

  await fakePosts(page, 1);
  await searchField(page).fill('a post');
  await expect(photos(page)).toHaveCount(1);
  await expect(nothing(page)).toHaveCount(0);
});

test('[032-AC9] the menu has no «Explore», and its old address leads to the search', async ({ page }) => {
  await fakeExplore(page, 3);
  await page.goto('/explore');

  await expect(page).toHaveURL('/search');
  await expect(photos(page)).toHaveCount(3);
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Explore' })).toHaveCount(0);
});
