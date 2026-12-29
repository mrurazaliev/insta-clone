import { expect, type APIRequestContext, type Locator, type Page, type PlaywrightWorkerArgs } from '@playwright/test';
import { colourAt } from './colours';
import type { Picture } from './create-window';
import { createAccount, filesUrl, visitorAddress, webUrl } from './fixtures';
import { blue, png } from './pictures';
import { fakeFeed } from './posts';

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

// Makes a Story 25 hours old (backend/test/e2eServer.ts).
export async function endStory(request: APIRequestContext, id: string) {
  const res = await request.post(`${filesUrl}/files/${id}`);
  if (res.status() !== 204) throw new Error(`ending a Story was answered ${res.status()}`);
}

export async function likeStory(request: APIRequestContext, id: string) {
  const res = await request.put(`${webUrl}/api/stories/${id}/like`);
  if (!res.ok()) throw new Error(`a like was answered ${res.status()}`);
}

// Another person who has published Stories of these colours, from old to new.
export async function newAuthor(playwright: PlaywrightWorkerArgs['playwright'], colours: Parameters<typeof png>[2] = [[blue]]) {
  const request = await playwright.request.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
  const { username } = await createAccount(request);
  const stories = [];
  for (const row of colours) stories.push(await publishStory(request, { photo: png(90, 160, [row]) }));
  return { request, username, stories };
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
    // links by name; nobody else has an avatar
    avatars: {} as Record<string, string>,
    ownAvatar: null as string | null,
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
    const authors = row.names.slice(start, next).map((username) => ({ username, avatar: row.avatars[username] ?? null }));
    await route.fulfill({ json: { own: row.own, ownAvatar: row.ownAvatar, authors, next: row.names.length > next ? String(next) : null } });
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

// The viewer, whoever's Stories it shows, and what stands in it.
export const viewer = (page: Page) => page.getByRole('dialog', { name: /'s stories$/ });
export const inViewer = (page: Page, name: string) => viewer(page).getByRole('button', { name, exact: true });
export const openPhoto = (page: Page) => viewer(page).getByRole('img');
// how much of each bar is filled, from 0 to 1
export const bars = (page: Page) =>
  viewer(page)
    .locator('[data-bar]')
    .evaluateAll((all) => all.map((bar) => bar.firstElementChild!.getBoundingClientRect().width / bar.getBoundingClientRect().width));

// Answers as the server and the storage do for the row, the Stories of these authors and their files.
// `boris: 2` gives Boris the Stories boris-1 and boris-2, from old to new. The test can change the answers.
export async function fakeStories(page: Page, counts: Record<string, number>, own?: string) {
  // posts of other tests would ask the storage for their photos
  await fakeFeed(page, []);
  const row = await fakeTray(page, Object.keys(counts).filter((name) => name !== own), own !== undefined);
  const stories = Object.fromEntries(
    Object.entries(counts).map(([author, count]) => [author, Array.from({ length: count }, (_, i) => madeUpStory(`${author}-${i + 1}`))]),
  );
  const server = {
    row,
    stories,
    // the authors, links and files the page has asked for, in order
    authors: [] as string[],
    links: [] as string[],
    files: [] as string[],
    // the Stories it has reported as seen, and those that ended meanwhile
    views: [] as string[],
    gone: [] as string[],
    viewsFail: false,
  };

  await page.route('**/api/stories?author=*', async (route) => {
    const author = new URL(route.request().url()).searchParams.get('author')!;
    server.authors.push(author);
    const found = server.stories[author] ?? [];
    if (found.length === 0) return route.fulfill({ status: 404, json: { code: 'not_found' } });
    await route.fulfill({ json: { author, authorAvatar: row.avatars[author] ?? null, own: author === own, stories: found } });
  });
  await page.route('**/api/stories/*/links', async (route) => {
    const id = new URL(route.request().url()).pathname.split('/')[3]!;
    server.links.push(id);
    // a watched Story gets no new link, only its author does
    const isWatched = server.views.includes(id) && !own;
    if (isWatched || server.gone.includes(id)) return route.fulfill({ status: 404, json: { code: 'not_found' } });
    await route.fulfill({ json: { file: `${filesUrl}/files/${id}`, cover: null } });
  });
  await page.route('**/api/stories/*/view', async (route) => {
    server.views.push(new URL(route.request().url()).pathname.split('/')[3]!);
    await route.fulfill(server.viewsFail ? { status: 500, json: { code: 'server_error' } } : { status: 204 });
  });
  await page.route(`${filesUrl}/**`, async (route) => {
    server.files.push(new URL(route.request().url()).pathname.replace('/files/', ''));
    await route.fulfill({ contentType: 'image/png', body: png(9, 16) });
  });

  return server;
}

const madeUpStory = (id: string) => ({
  id,
  kind: 'photo',
  color: '#102030',
  createdAt: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
  mentions: [],
  liked: false,
  comments: 0,
});

// The answer about the links of this Story stays on its way until release() is called, and the splash waits for it.
export async function holdLinks(page: Page, id: string) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/stories/${id}/links`, async (route) => {
    await released;
    await route.fallback();
  });
  return release;
}

// the Story of `fakeStories` that is seen now, its file has loaded
export const expectOpen = (page: Page, id: string) => expect(openPhoto(page)).toHaveAttribute('src', `${filesUrl}/files/${id}`);

export async function openFromRow(page: Page, author: string) {
  await page.goto('/');
  await authors(page).and(page.getByRole('button', { name: `${author}'s stories` })).click();
  await viewer(page).waitFor();
}
