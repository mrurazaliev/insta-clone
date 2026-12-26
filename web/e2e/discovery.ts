import type { Page, Route } from '@playwright/test';
import { filesUrl, webUrl } from './fixtures';
import { serverError } from './panels';
import { png } from './pictures';

// Search and Explore.
export const main = (page: Page) => page.getByRole('main');
export const searchField = (page: Page) => main(page).getByRole('searchbox', { name: 'Search' });
export const people = (page: Page) => main(page).getByRole('listitem');
export const photos = (page: Page) => main(page).getByRole('link').filter({ has: page.getByRole('img') });
export const loadError = "Couldn't load. Check your connection and try again.";
export const tryAgain = (page: Page) => main(page).getByRole('button', { name: 'Try again' }).click();

type Person = { username: string; name: string; avatar: string | null };
export const madeUpPeople = (count: number, name = 'Somebody'): Person[] =>
  Array.from({ length: count }, (_, i) => ({ username: `person.${i + 1}`, name, avatar: null }));

// Answers the search of people with this, and finds no posts. The test can change it, and sees what was asked for.
export async function fakeSearch(page: Page, answer: { people: Person[]; more: boolean }) {
  const server = { answer, asked: [] as string[], fails: false };
  await page.route('**/api/search*', async (route: Route) => {
    server.asked.push(new URL(route.request().url()).searchParams.get('text')!);
    await (server.fails ? serverError(route) : route.fulfill({ json: server.answer }));
  });
  await page.route('**/api/search/posts*', (route: Route) => route.fulfill({ json: { posts: [], next: null } }));
  return server;
}

// Answers for Explore as the server does, with so many posts.
export async function fakeExplore(page: Page, total: number) {
  const server = { asked: [] as string[], fails: false };
  const all = Array.from({ length: total }, (_, i) => ({
    id: `post-${i + 1}`,
    author: `person.${i + 1}`,
    photo: `${filesUrl}/files/photo-${i + 1}`,
    photos: 1 + (i % 2),
  }));
  await page.route('**/api/explore*', async (route: Route) => {
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    server.asked.push(after);
    if (server.fails) return serverError(route);
    const end = Number(after) + 12;
    await route.fulfill({ json: { posts: all.slice(Number(after), end), next: end < total ? String(end) : null } });
  });
  await page.route(`${filesUrl}/**`, (route) => route.fulfill({ contentType: 'image/png', body: png(8, 8) }));
  return server;
}

// The real Explore without the posts of other tests, which publish at the same time.
export async function onlyExploreOf(page: Page, author: string) {
  await page.route('**/api/explore*', async (route) => {
    try {
      const response = await route.fetch();
      let { posts, next } = await response.json();
      for (let part = 1; next && part < 10; part++) {
        const older = await (await page.request.get(`${webUrl}/api/explore?after=${encodeURIComponent(next)}`)).json();
        posts = posts.concat(older.posts);
        next = older.next;
      }
      await route.fulfill({ response, json: { posts: posts.filter((post: { author: string }) => post.author === author), next: null } });
    } catch {
      // the test has ended before the answer came
    }
  });
}
