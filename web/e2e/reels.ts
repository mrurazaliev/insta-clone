import type { APIRequestContext, Page } from '@playwright/test';
import type { Picture } from './create-window';
import { createButton, createWindow } from './create-window';
import { expect, webUrl } from './fixtures';
import type { Post } from './posts';
import { contentOf } from './videos';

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
