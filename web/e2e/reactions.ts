import type { APIRequestContext, PlaywrightWorkerArgs, Route } from '@playwright/test';
import { createAccount, visitorAddress, webUrl, type Page } from './fixtures';
import { serverError } from './panels';

// Likes and comments under a post.
// While a post is open in a window, the page below is hidden from everyone.
export const main = (page: Page) => page.getByRole('main').or(page.getByRole('dialog', { name: 'Post', exact: true }));
export const like = (page: Page) => main(page).getByRole('button', { name: 'Like', exact: true });
export const unlike = (page: Page) => main(page).getByRole('button', { name: 'Unlike', exact: true });
export const likes = (page: Page, n: number) => main(page).getByText(`Likes: ${n}`, { exact: true });
export const commentsLink = (page: Page, n: number) => main(page).getByRole('link', { name: `Comments: ${n}`, exact: true });

// in an open post the number stands on a button that leads to the field
export const commentsButton = (page: Page, n: number) => main(page).getByRole('button', { name: `Comments: ${n}`, exact: true });

export const section = (page: Page) => page.getByRole('region', { name: /^Comments: \d+$/ });
export const comments = (page: Page) => section(page).getByRole('listitem');
export const field = (page: Page) => section(page).getByRole('textbox', { name: 'Add a comment' });
export const send = (page: Page) => section(page).getByRole('button', { name: 'Post', exact: true });
export const alert = (page: Page) => section(page).getByRole('alert');
export const none = (page: Page) => section(page).getByText('No comments yet. Write the first one.', { exact: true });
export const askToDelete = (page: Page, text: string) =>
  comments(page).filter({ hasText: text }).getByRole('button', { name: 'Delete comment' }).click();

// Somebody else, with a session of their own.
export async function otherPerson(playwright: PlaywrightWorkerArgs['playwright']) {
  const request = await playwright.request.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
  return { request, username: (await createAccount(request)).username };
}

// Past the site, on behalf of whoever is logged in.
export async function addComment(request: APIRequestContext, post: string, text: string) {
  const res = await request.post(`${webUrl}/api/posts/${post}/comments`, { data: { requestId: crypto.randomUUID(), text } });
  if (res.status() !== 201) throw new Error(`a comment was answered ${res.status()}`);
  return (await res.json()) as { id: string };
}

export const savedPost = async (request: APIRequestContext, post: string) =>
  (await (await request.get(`${webUrl}/api/posts/${post}`)).json()) as { likes: number; liked: boolean; comments: number };

// the texts of the comments that the server has, from new to old
export async function savedComments(request: APIRequestContext, post: string) {
  const { comments } = await (await request.get(`${webUrl}/api/posts/${post}/comments`)).json();
  return comments.map((comment: { text: string }) => comment.text) as string[];
}

// Answers for the comments as the server does, with so many of them. The test can make it fail.
export async function fakeComments(page: Page, total: number, text = 'comment') {
  const made = (id: string, text: string, author = 'vera') => ({
    id,
    author,
    authorAvatar: null,
    text,
    createdAt: new Date().toISOString(),
    likes: 0,
    liked: false,
    parentId: null,
    answers: 0,
    mayDelete: true,
  });
  const all = Array.from({ length: total }, (_, i) => made(`comment-${i + 1}`, `${text} ${i + 1}`, i ? 'vera' : 'v'.repeat(30)));
  // new ones do not move the places of the old ones
  const added: typeof all = [];
  const server = {
    asked: [] as string[],
    fails: false,
    count: total,
    add: (text: string) => {
      const comment = made(`added-${added.length + 1}`, text);
      added.unshift(comment);
      server.count += 1;
      return comment;
    },
  };
  await page.route('**/api/posts/*/comments*', async (route: Route) => {
    if (route.request().method() !== 'GET') return serverError(route);
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    server.asked.push(after);
    if (server.fails) return serverError(route);
    const end = Number(after) + 20;
    const comments = [...(after ? [] : added), ...all.slice(Number(after), end)];
    await route.fulfill({ json: { count: server.count, comments, next: end < total ? String(end) : null } });
  });
  return server;
}
