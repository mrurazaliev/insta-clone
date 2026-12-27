import type { APIRequestContext, Route } from '@playwright/test';
import { expect, webUrl, type Page } from './fixtures';
import { inViewer, openPhoto, viewer } from './stories';

// The list of those who have seen the Story, and its comments. Both stand above the viewer.
export const viewersPanel = (page: Page) => page.getByRole('dialog', { name: /^Seen by \d+$/ });
export const commentsPanel = (page: Page) => page.getByRole('dialog', { name: /^Comments: \d+$/ });

export const loadError = "Couldn't load. Check your connection and try again.";
export const sendFailed = "Couldn't send. Check your connection and try again.";
export const connectionLost = "Connection lost. Try again when you're back online.";
export const tooMany = 'Too many requests. Try again later.';
export const unavailable = 'Story unavailable';

export const serverError = (route: Route) => route.fulfill({ status: 500, json: { code: 'server_error' } });

// Opens the Stories of this person by the link. They stand still, so that a test has time.
export async function openStill(page: Page, author: string) {
  await page.goto(`/stories/${author}`);
  await expect(openPhoto(page)).toBeVisible();
  // the splash may still cover the viewer, and a press goes through it
  await expect(page.locator('.splash')).toBeHidden();
  await inViewer(page, 'Pause').click();
}

export const openComments = (page: Page) => viewer(page).getByRole('button', { name: /^Comments: \d+$/ }).click();
export const comments = (page: Page) => commentsPanel(page).getByRole('listitem');
export const field = (page: Page) => commentsPanel(page).getByRole('textbox', { name: 'Add a comment' });
export const send = (page: Page) => commentsPanel(page).getByRole('button', { name: 'Send', exact: true });
export const alert = (page: Page) => commentsPanel(page).getByRole('alert');
export const discardQuestion = (page: Page) => page.getByRole('alertdialog', { name: /^Discard changes\?/ });
export const deleteQuestion = (page: Page) => page.getByRole('alertdialog', { name: 'Delete comment?' });
export const inQuestion = (page: Page, name: 'Delete' | 'Cancel' | 'Discard') => page.getByRole('alertdialog').getByRole('button', { name, exact: true });
export const askToDelete = (page: Page, text: string) => comments(page).filter({ hasText: text }).getByRole('button', { name: 'Delete comment' }).click();

// Writes a comment past the site, on behalf of whoever is logged in.
export async function addComment(request: APIRequestContext, story: string, text: string) {
  const res = await request.post(`${webUrl}/api/stories/${story}/comments`, { data: { requestId: crypto.randomUUID(), text } });
  if (res.status() !== 201) throw new Error(`a comment was answered ${res.status()}`);
  return (await res.json()) as { id: string };
}

// the texts of the comments that the server has, from new to old
export async function savedComments(request: APIRequestContext, story: string) {
  const { comments } = await (await request.get(`${webUrl}/api/stories/${story}/comments`)).json();
  return comments.map((comment: { text: string }) => comment.text) as string[];
}
