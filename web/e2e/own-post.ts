import type { Page } from '@playwright/test';
import { captionOf, onlyPostsOf, publish } from './posts';

// a post that is open in a window hides the page below
export const posts = (page: Page) => page.getByRole('main').or(page.getByRole('dialog', { name: 'Post', exact: true })).getByRole('article');
export const caption = (page: Page) => captionOf(posts(page));
export const emptyFeed = (page: Page) => page.getByText(/Share the first one/);
export const options = (page: Page) => page.getByRole('button', { name: 'Post options' });
export const postMenu = (page: Page) => page.getByRole('dialog', { name: 'Post options' });
export const menuItem = (page: Page, name: string) => postMenu(page).getByRole('button', { name, exact: true });
export const editWindow = (page: Page) => page.getByRole('dialog', { name: 'Edit', exact: true });
export const field = (page: Page) => editWindow(page).getByRole('textbox', { name: 'Caption' });
export const save = (page: Page) => editWindow(page).getByRole('button', { name: 'Save' });
export const discard = (page: Page) => page.getByRole('alertdialog', { name: /^Discard changes\?/ });
export const deleteQuestion = (page: Page) =>
  page.getByRole('alertdialog', { name: "Delete post? It will disappear from the site. You can't restore it yet." });

export type Place = 'feed' | 'page';
export const places: Place[] = ['feed', 'page'];

// One's own post, on Home or on its page.
export async function openOwn(page: Page, author: string, place: Place = 'feed') {
  const post = await publish(page.request, { caption: 'the old caption' });
  await onlyPostsOf(page, author);
  await page.goto(place === 'feed' ? '/' : `/p/${post.id}`);
  await posts(page).first().waitFor();
  return post;
}

export async function choose(page: Page, item: 'Edit' | 'Delete') {
  await options(page).click();
  await menuItem(page, item).click();
}

// how many requests change this post
export function countChanges(page: Page, id: string) {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith(`/api/posts/${id}`) && request.method() !== 'GET') sent.push(request.method());
  });
  return sent;
}
