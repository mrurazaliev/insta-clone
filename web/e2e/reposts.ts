import type { APIRequestContext, Page, Route } from '@playwright/test';
import { filesUrl, webUrl } from './fixtures';
import { serverError } from './panels';
import { png } from './pictures';
import { main } from './reactions';

// Reposts: the button under a publication and the tab in a profile.
export const repost = (page: Page) => main(page).getByRole('button', { name: 'Repost', exact: true });
export const undo = (page: Page) => main(page).getByRole('button', { name: 'Undo repost', exact: true });
export const reposts = (page: Page, n: number) => main(page).getByText(`Reposts: ${n}`, { exact: true });
export const tab = (page: Page) => page.getByRole('main').getByRole('link', { name: 'Reposts', exact: true });

// Past the site, on behalf of whoever is logged in.
export async function makeRepost(request: APIRequestContext, post: string) {
  const res = await request.put(`${webUrl}/api/posts/${post}/repost`);
  if (res.status() !== 200) throw new Error(`a repost was answered ${res.status()}`);
}

export const savedPost = async (request: APIRequestContext, post: string) =>
  (await (await request.get(`${webUrl}/api/posts/${post}`)).json()) as { reposts: number; reposted: boolean };

// Answers for the tab as the server does, with so many reposts. The test can make it fail.
export async function fakeReposts(page: Page, total: number) {
  const server = { asked: [] as string[], fails: false };
  const all = Array.from({ length: total }, (_, i) => ({
    id: `post-${i + 1}`,
    author: `person.${i + 1}`,
    photo: `${filesUrl}/files/photo-${i + 1}`,
    photos: 1,
    alt: '',
    isVideo: i % 2 === 1,
  }));
  await page.route('**/api/profiles/*/reposts*', async (route: Route) => {
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    server.asked.push(after);
    if (server.fails) return serverError(route);
    const end = Number(after) + 12;
    await route.fulfill({ json: { posts: all.slice(Number(after), end), next: end < total ? String(end) : null } });
  });
  await page.route(`${filesUrl}/**`, (route) => route.fulfill({ contentType: 'image/png', body: png(8, 8) }));
  return server;
}
