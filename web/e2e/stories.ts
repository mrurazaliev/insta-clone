import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { colourAt } from './colours';
import type { Picture } from './create-window';
import { webUrl } from './fixtures';
import { png } from './pictures';

type Options = { photo?: Buffer; color?: string; mentions?: { username: string; x: number; y: number }[] };

// Publishes a Story past the window, on behalf of whoever is logged in.
export async function publishStory(request: APIRequestContext, { photo = png(90, 160), color = '#102030', mentions = [] }: Options = {}) {
  const sent = await request.post(`${webUrl}/api/story-files?kind=photo`, { data: photo, headers: { 'Content-Type': 'image/png' } });
  if (sent.status() !== 201) throw new Error(`a file of a Story was answered ${sent.status()}`);

  const file = (await sent.json()).id;
  const res = await request.post(`${webUrl}/api/stories`, { data: { requestId: crypto.randomUUID(), file, color, mentions } });
  if (res.status() !== 201) throw new Error(`a Story was answered ${res.status()}`);
  return (await res.json()) as { id: string };
}

// The row of circles on Home and what stands in it.
export const tray = (page: Page) => page.getByRole('region', { name: 'Stories' });
export const own = (page: Page) => tray(page).getByRole('button', { name: 'Your story' });
export const plus = (page: Page) => tray(page).getByRole('button', { name: 'Create story' });
export const authors = (page: Page) => tray(page).getByRole('button', { name: /'s stories$/ });
export const authorNames = async (page: Page) =>
  (await authors(page).evaluateAll((circles) => circles.map((circle) => circle.getAttribute('aria-label')!))).map((name) => name.replace("'s stories", ''));

// true when something around the circle is really coloured, not white, black or grey
export async function hasRing(circle: Locator) {
  const { width, height } = (await circle.boundingBox())!;
  // the ring stands at the upper edge, in the middle
  const colour = await colourAt(circle, 0.5, 1.5 / height);
  expect(width).toBeGreaterThan(0);
  const parts = colour.split(',').map(Number);
  return parts.some(Number.isNaN) || Math.max(...parts) - Math.min(...parts) > 60;
}

// Answers for the row as the server does, from these authors. The test can change them.
export async function fakeTray(page: Page, names: string[], isOwn = false) {
  const row = {
    names,
    own: isOwn,
    // the places the page has asked for: '' is the beginning
    asked: [] as string[],
    fails: false,
  };

  await page.route('**/api/tray*', async (route) => {
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    row.asked.push(after);
    if (row.fails) return route.fulfill({ status: 500, json: { code: 'server_error' } });
    const start = Number(after);
    const next = start + 20;
    await route.fulfill({ json: { own: row.own, authors: row.names.slice(start, next), next: row.names.length > next ? String(next) : null } });
  });

  return row;
}

export const madeUpNames = (count: number) => Array.from({ length: count }, (_, i) => `author.${i + 1}`);

// The window of a new Story.
export const storyWindow = (page: Page) => page.getByRole('dialog', { name: 'New story' });
export const inStoryWindow = (page: Page, name: string) => storyWindow(page).getByRole('button', { name, exact: true });
// the picture in the frame takes the whole frame, with the empty place around it
export const framed = (page: Page, name: string) => storyWindow(page).getByRole('img', { name, exact: true });

export async function openStoryWindow(page: Page) {
  await page.goto('/');
  await plus(page).click();
  await storyWindow(page).waitFor();
}

// chooses files with whatever button the window has for it
export async function chooseFile(page: Page, file: Picture) {
  const chooser = page.waitForEvent('filechooser');
  await storyWindow(page).getByRole('button', { name: /^(Select from device|Another file)$/ }).click();
  await (await chooser).setFiles(file);
}

type Saved = { id: string; color: string; createdAt: string; mentions: { username: string }[] };

// The active Stories of an author as the server keeps them, from old to new.
export async function savedStories(request: APIRequestContext, author: string) {
  const res = await request.get(`${webUrl}/api/stories?author=${author}`);
  return res.status() === 404 ? [] : ((await res.json()).stories as Saved[]);
}

// Shows the saved file of a Story in a tab of its own, to look at its size and colours.
export async function openSavedPhoto(page: Page, id: string) {
  const { file } = await (await page.request.get(`${webUrl}/api/stories/${id}/links`)).json();
  const photo = await (await page.request.get(file)).body();
  const tab = await page.context().newPage();
  await tab.setContent(`<img src="data:image/jpeg;base64,${photo.toString('base64')}">`);
  await expect.poll(() => tab.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  return tab.locator('img');
}
