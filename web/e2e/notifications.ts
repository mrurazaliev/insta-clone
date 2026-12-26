import type { APIRequestContext, Page } from '@playwright/test';
import { webUrl } from './fixtures';

// The section «Notifications» and its number in the menu.
export const main = (page: Page) => page.getByRole('main');
export const rows = (page: Page) => main(page).getByRole('list').getByRole('listitem');
// opened from the menu
export const panel = (page: Page) => page.getByRole('dialog', { name: /^(Notifications|Уведомления)$/ });
export const inPanel = (page: Page) => panel(page).getByRole('listitem');
export const empty = (page: Page) => main(page).getByText('Likes, comments and new followers will appear here.');
export const bell = (page: Page) => page.getByRole('link', { name: /^Notifications/ });
export const withNumber = (n: number | string) => `Notifications New notifications: ${n}`;

// Past the site, on behalf of whoever is logged in.
export async function put(request: APIRequestContext, path: string) {
  const res = await request.put(`${webUrl}/api/${path}`);
  if (!res.ok()) throw new Error(`${path} was answered ${res.status()}`);
}

export async function commentStory(request: APIRequestContext, story: string, text: string) {
  const res = await request.post(`${webUrl}/api/stories/${story}/comments`, { data: { requestId: crypto.randomUUID(), text } });
  if (!res.ok()) throw new Error(`a comment was answered ${res.status()}`);
}

// Answers for the list as the server does, with so many rows. The test can make it fail.
export async function fakeList(page: Page, total: number, seenTo: string | null = null) {
  const start = Date.now();
  const all = Array.from({ length: total }, (_, i) => ({
    key: `key-${i + 1}`,
    kind: 'postComment',
    username: 'vera',
    avatar: null,
    createdAt: new Date(start - i * 60_000).toISOString(),
    text: `comment ${i + 1}`,
    postId: 'a-post',
    photo: null,
    available: true,
  }));
  const server = { asked: [] as string[], seen: [] as string[], fails: false };
  await page.route('**/api/notifications*', async (route) => {
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    server.asked.push(after);
    if (server.fails) return route.fulfill({ status: 500, json: { code: 'server_error' } });
    const end = Number(after) + 20;
    await route.fulfill({ json: { notifications: all.slice(Number(after), end), next: end < total ? String(end) : null, seenTo } });
  });
  await page.route('**/api/notifications/seen', async (route) => {
    server.seen.push(route.request().postDataJSON().to);
    await route.fulfill({ status: 204 });
  });
  return server;
}
