import { randomUUID } from 'node:crypto';
import { expect, signUp, visitorAddress, webUrl, type APIRequestContext, type Browser, type Page } from './fixtures';

// Another person with a browser of their own.
export async function newPerson(browser: Browser) {
  const context = await browser.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
  const { username } = await signUp(context);
  return { username, context, request: context.request };
}

export async function sendText(request: APIRequestContext, to: string, text = 'Hello') {
  const res = await request.post(`${webUrl}/api/chats/with/${to}/messages`, { data: { requestId: randomUUID(), text } });
  expect(res.status()).toBe(201);
  return (await res.json()) as { id: string; number: number };
}

export async function markRead(request: APIRequestContext, name: string, to: number) {
  const res = await request.put(`${webUrl}/api/chats/with/${name}/read`, { data: { to } });
  expect(res.status()).toBe(204);
}

// the link of the menu that is on the screen
export const messagesLink = (page: Page) => page.getByRole('link', { name: /^Messages/ });
export const withNumber = (n: number) => `Messages Chats with new messages: ${n}`;

// hides or shows the tab, as far as the page can know
export const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((isHidden) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: isHidden ? 'hidden' : 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

const content = (page: Page) => page.getByRole('main');
export const messages = (page: Page) => content(page).getByRole('log').getByRole('listitem');
export const field = (page: Page) => content(page).getByRole('textbox', { name: 'Write a message' });
export const send = (page: Page) => content(page).getByRole('button', { name: 'Send', exact: true });

// what the other person has in the chat
export async function textsOf(request: APIRequestContext, name: string) {
  const res = await request.get(`${webUrl}/api/chats/with/${name}`);
  return ((await res.json()) as { messages: { text: string }[] }).messages.map(({ text }) => text);
}
