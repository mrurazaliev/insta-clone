import type { APIRequestContext, Page } from '@playwright/test';
import { webUrl } from './fixtures';
import { png } from './pictures';

// Close friends and Instants.
export const main = (page: Page) => page.getByRole('main');
export const newInstant = (page: Page) => main(page).getByRole('button', { name: 'New Instant', exact: true });
export const sendWindow = (page: Page) => page.getByRole('dialog', { name: 'New Instant' });
export const inWindow = (page: Page, name: string) => sendWindow(page).getByRole('button', { name, exact: true });
export const group = (page: Page, name: 'Close friends' | 'Mutual follows') => sendWindow(page).getByRole('radio', { name });
export const circle = (page: Page, username: string, n: number) => main(page).getByRole('button', { name: `New Instants from ${username}: ${n}`, exact: true });
export const viewer = (page: Page, username: string) => page.getByRole('dialog', { name: `Instant from ${username}` });

export const choosePhoto = (page: Page, name = 'sea.png', buffer = png(60, 40)) =>
  sendWindow(page).locator('input[type="file"]').first().setInputFiles({ name, mimeType: 'image/png', buffer });

const put = async (request: APIRequestContext, path: string) => {
  const res = await request.put(`${webUrl}/api/${path}`);
  if (!res.ok()) throw new Error(`${path} was answered ${res.status()}`);
};
export const follow = (request: APIRequestContext, username: string) => put(request, `profiles/${username}/follow`);
export const addFriend = (request: APIRequestContext, username: string) => put(request, `close-friends/${username}`);

// Past the site, on behalf of whoever is logged in.
export async function sendInstant(request: APIRequestContext, to: 'close' | 'mutual' = 'close', photo = png(60, 40)) {
  const saved = await request.post(`${webUrl}/api/instant-photos`, { data: photo, headers: { 'Content-Type': 'image/png' } });
  const { id } = await saved.json();
  const res = await request.post(`${webUrl}/api/instants`, { data: { requestId: crypto.randomUUID(), photo: id, to } });
  if (res.status() !== 201) throw new Error(`an Instant was answered ${res.status()}`);
  return id as string;
}

export const waitingFor = async (request: APIRequestContext) =>
  (await (await request.get(`${webUrl}/api/instants`)).json()).authors as { username: string; instants: string[] }[];
