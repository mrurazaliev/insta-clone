import type { APIRequestContext, Locator, Page } from '@playwright/test';
import type { Picture } from './create-window';
import { createButton, createWindow } from './create-window';
import { expect, filesUrl, webUrl } from './fixtures';
import { serverError } from './panels';
import { png } from './pictures';
import { madeUpPost, type Post } from './posts';
import { clip, contentOf } from './videos';

// The window of a new Reel.
export const reelWindow = (page: Page) => page.getByRole('dialog', { name: 'New reel' });
export const inReelWindow = (page: Page, name: string) => reelWindow(page).getByRole('button', { name, exact: true });
export const reelVideo = (page: Page) => reelWindow(page).locator('video');
export const reelCover = (page: Page) => reelWindow(page).getByRole('img', { name: 'Cover' });
export const coverSlider = (page: Page) => reelWindow(page).getByRole('slider', { name: 'Cover' });

export async function openReelWindow(page: Page, path = '/') {
  await page.goto(path);
  await createButton(page).click();
  await createWindow(page).getByRole('button', { name: 'Create reel' }).click();
  await reelWindow(page).waitFor();
}

// a file of the test or a path on the disk
export async function chooseVideo(page: Page, file: Picture | string) {
  const chooser = page.waitForEvent('filechooser');
  await reelWindow(page).getByRole('button', { name: /^(Select from device|Another video)$/ }).click();
  await (await chooser).setFiles(file);
}

export async function openReelWith(page: Page, file: Picture) {
  await openReelWindow(page);
  await chooseVideo(page, file);
  await expect(reelVideo(page)).toBeVisible();
}

export const shareReel = (page: Page) => inReelWindow(page, 'Share').click();

// The Reels of an author as the server keeps them, from new to old.
export async function savedReels(request: APIRequestContext, author: string) {
  const { posts } = await (await request.get(`${webUrl}/api/profiles/${author}/posts`)).json();
  return Promise.all((posts as { id: string }[]).map(async ({ id }) => (await (await request.get(`${webUrl}/api/posts/${id}`)).json()) as Post));
}

// the only Reel of this author, after the window has closed
export async function publishedReel(page: Page, author: string) {
  await expect(reelWindow(page)).toHaveCount(0, { timeout: 20_000 });
  const reels = await savedReels(page.request, author);
  expect(reels).toHaveLength(1);
  const [reel] = reels;
  const file = await (await page.request.get(reel!.video!.link)).body();
  const cover = await (await page.request.get(reel!.photos[0]!)).body();
  return { ...reel!, file, cover, ...(await contentOf(file)) };
}

// which files the page has sent, in order; the Reel itself is 'reel'
export function countSentReels(page: Page) {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/api\/(reel-files|reels)/.test(request.url())) sent.push(new URL(request.url()).searchParams.get('kind') ?? 'reel');
  });
  return sent;
}

// Publishes a Reel past the window, on behalf of whoever is logged in.
export async function publishReel(request: APIRequestContext, caption = 'a short walk', video: 'tall.mp4' | 'turned.mov' = 'tall.mp4') {
  const send = async (kind: 'video' | 'cover', { buffer: data, mimeType }: Pick<Picture, 'buffer' | 'mimeType'>) => {
    const res = await request.post(`${webUrl}/api/reel-files?kind=${kind}`, { data, headers: { 'Content-Type': mimeType } });
    if (res.status() !== 201) throw new Error(`the ${kind} was answered ${res.status()} ${await res.text()}`);
    return (await res.json()).id as string;
  };
  const files = { video: await send('video', clip(video)), cover: await send('cover', { buffer: png(180, 320), mimeType: 'image/png' }) };
  const res = await request.post(`${webUrl}/api/reels`, { data: { requestId: crypto.randomUUID(), caption, ...files } });
  if (res.status() !== 201) throw new Error(`a reel was answered ${res.status()}`);
  return (await res.json()) as Post;
}

// A Reel that only the page knows. Its video lasts three seconds.
export const madeUpReel = (n: number, changes: Partial<Post> = {}) =>
  madeUpPost(n, { caption: `reel ${n}`, photos: [`${filesUrl}/files/cover-${n}`], video: { link: `${filesUrl}/files/video-${n}`, hasSound: true }, ...changes });

// Answers for the storage: a video or a cover. `expired` are the names whose links do not work.
export async function fakeReelFiles(page: Page) {
  const storage = { asked: [] as string[], expired: new Set<string>() };
  await page.route(`${filesUrl}/**`, async (route) => {
    const name = new URL(route.request().url()).pathname.replace('/files/', '');
    storage.asked.push(name);
    if (storage.expired.has(name)) return route.fulfill({ status: 403 });
    if (!name.startsWith('video')) return route.fulfill({ contentType: 'image/png', body: png(9, 16) });
    // without parts of a file a player cannot go to another moment
    const { buffer } = clip('tall.mp4');
    const start = Number(/^bytes=(\d+)-/.exec(route.request().headers().range ?? '')?.[1] ?? 0);
    const headers = { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${buffer.length - 1}/${buffer.length}` };
    await route.fulfill({ status: 206, contentType: 'video/mp4', headers, body: buffer.subarray(start) });
  });
  return storage;
}

// Answers for the section «Reels» as the server does, from this list, five in a part. The test can change the list.
export async function fakeReels(page: Page, reels: Post[] = []) {
  const server = { reels, asked: [] as string[], fails: false, files: await fakeReelFiles(page) };
  await page.route('**/api/reels*', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    server.asked.push(after);
    if (server.fails) return serverError(route);
    const older = server.reels.slice(after ? server.reels.findIndex((reel) => reel.id === after) + 1 : 0);
    await route.fulfill({ json: { posts: older.slice(0, 5), next: older.length > 5 ? older[4]!.id : null } });
  });
  return server;
}

// Opens the section and waits until the splash is gone: a press that does not get through makes Playwright scroll the list.
export async function openReels(page: Page) {
  await page.goto('/reels');
  await expect(page.locator('.splash')).toBeHidden();
}

// The section «Reels»: all that are loaded, and the one that is on the screen.
export const reelItems = (page: Page) => page.getByRole('main').locator('article');
export const shownReel = (page: Page) => page.getByRole('main').locator('article:not([inert])');
export const isPlaying = (video: Locator) => video.evaluate((element: HTMLVideoElement) => !element.paused && element.readyState >= 2);
// how many videos of the page play
export const playingOn = (page: Page) =>
  page.locator('video').evaluateAll((videos) => videos.filter((video) => !(video as HTMLVideoElement).paused).length);
