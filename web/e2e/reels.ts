import type { APIRequestContext, Page } from '@playwright/test';
import type { Picture } from './create-window';
import { createButton, createWindow } from './create-window';
import { expect, filesUrl, webUrl } from './fixtures';
import { png } from './pictures';
import { madeUpPost, type Post } from './posts';
import { clip, contentOf, lasting } from './videos';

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
export async function publishReel(request: APIRequestContext, caption: string, video = clip('tall.mp4').buffer) {
  const [videoId, coverId] = await Promise.all(
    [['video', video, 'video/mp4'] as const, ['cover', png(180, 320), 'image/png'] as const].map(async ([kind, data, type]) => {
      const res = await request.post(`${webUrl}/api/reel-files?kind=${kind}`, { data, headers: { 'Content-Type': type } });
      if (res.status() !== 201) throw new Error(`a ${kind} was answered ${res.status()}`);
      return (await res.json()).id as string;
    }),
  );
  const res = await request.post(`${webUrl}/api/reels`, { data: { requestId: crypto.randomUUID(), video: videoId, cover: coverId, caption } });
  if (res.status() !== 201) throw new Error(`a Reel was answered ${res.status()}`);
  return (await res.json()) as Post;
}

// The page of Reels. Only the Reel on the screen can be reached, the others are `inert`.
export const openReel = (page: Page) => page.getByRole('main').getByRole('article');
export const inReel = (page: Page, name: string) => openReel(page).getByRole('button', { name, exact: true });
export const pageButton = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true });
export const playingVideo = (page: Page) => openReel(page).locator('video');
export const videoState = (page: Page) =>
  playingVideo(page).evaluate(({ currentTime, paused, muted, loop }: HTMLVideoElement) => ({ currentTime, paused, muted, loop }));
export const isPlaying = async (page: Page) => {
  const { currentTime } = await videoState(page);
  await expect.poll(async () => (await videoState(page)).currentTime).not.toBe(currentTime);
  expect((await videoState(page)).paused).toBe(false);
};

export const madeUpReel = (n: number, changes: Partial<Post> = {}): Post =>
  madeUpPost(n, { caption: `reel ${n}`, photos: [`${filesUrl}/files/cover-${n}`], video: { link: `${filesUrl}/files/video-${n}`, hasSound: true }, ...changes });

export const madeUpReels = (count: number) => Array.from({ length: count }, (_, i) => madeUpReel(i + 1));

// Answers for the page of Reels as the server does, by five, and for the storage. post-1 is the newest.
export async function fakeReels(page: Page, posts: Post[], seconds = 30) {
  const server = {
    posts,
    asked: [] as string[],
    // the videos the page has asked for, in order, each once
    videos: [] as string[],
    // links that do not work any more
    expired: new Set<string>(),
    fails: false,
  };
  const { buffer } = await lasting(seconds);
  const place = ({ id }: Post) => Number(id.replace('post-', ''));

  await page.route(/\/api\/reels(\?|$)/, async (route) => {
    const after = Number(new URL(route.request().url()).searchParams.get('after') ?? -Infinity);
    server.asked.push(Number.isFinite(after) ? String(after) : '');
    if (server.fails) return route.fulfill({ status: 500, json: { code: 'server_error' } });
    const older = server.posts.filter((post) => place(post) > after);
    const part = older.slice(0, 5);
    await route.fulfill({ json: { posts: part, next: older.length > 5 ? String(place(part.at(-1)!)) : null } });
  });
  await page.route(`${filesUrl}/**`, async (route) => {
    const { pathname, search } = new URL(route.request().url());
    const name = pathname.replace('/files/', '');
    if (server.expired.has(name + search)) return route.fulfill({ status: 403 });
    if (!name.startsWith('video-')) return route.fulfill({ contentType: 'image/png', body: png(180, 320) });
    if (!server.videos.includes(name)) server.videos.push(name);
    await route.fulfill({ contentType: 'video/mp4', body: buffer });
  });
  return server;
}

// The real Reels without those of other tests, which publish at the same time.
export async function onlyReelsOf(page: Page, author: string) {
  await page.route(/\/api\/reels(\?|$)/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    try {
      const response = await route.fetch();
      let { posts, next } = await response.json();
      for (let part = 1; next && part < 10; part++) {
        const older = await (await page.request.get(`${webUrl}/api/reels?after=${encodeURIComponent(next)}`)).json();
        posts = posts.concat(older.posts);
        next = older.next;
      }
      await route.fulfill({ response, json: { posts: posts.filter((post: Post) => post.author === author), next: null } });
    } catch {
      // the test has ended before the answer came
    }
  });
}
