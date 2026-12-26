import { messages, newPerson, sendText, textsOf } from './chats';
import { expect, test, webUrl, type Page } from './fixtures';
import { publish } from './posts';
import { sleepingServer, wakingText } from './sleeping-server';

const sending = '**/api/chats/with/*/messages';
const loadError = "Couldn't load. Check your connection and try again.";
const seconds = 1000;

const window = (page: Page) => page.getByRole('dialog', { name: 'Send in a chat' });
const person = (page: Page, username: string) => window(page).getByRole('button', { name: new RegExp(`^${username}`) });
const search = (page: Page) => window(page).getByRole('textbox', { name: 'To:' });
const inChat = (page: Page, id: string) => messages(page).last().locator(`a[href="/p/${id}"]`);

async function openWindow(page: Page, postId: string) {
  await page.goto(`/p/${postId}`);
  await page.getByRole('button', { name: 'Send in a chat' }).click();
  await expect(window(page)).toBeVisible();
}

test('[009-AC52] [009-AC53] a post goes to a chat and to a found person, and opens from there', async ({ page, account, browser }) => {
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  await sendText(boris.request, account!.username);
  const post = await publish(page.request, { caption: 'a quiet evening by the sea' });

  await openWindow(page, post.id);
  const note = window(page).getByRole('textbox', { name: 'Message…' });
  await note.fill('a'.repeat(2201));
  await expect(window(page).getByText('No more than 2,200 characters')).toBeVisible();
  await expect(person(page, boris.username)).toBeDisabled();
  await note.fill('look at this');
  await person(page, boris.username).click();
  await expect(window(page).getByRole('status')).toHaveText('Sent');
  await expect(note).toHaveValue('');
  await search(page).fill(vera.username.slice(0, 8));
  await person(page, vera.username).click();
  await expect(window(page).getByRole('status')).toHaveText('Sent');
  await window(page).getByRole('button', { name: 'Close' }).click();
  await expect(window(page)).toHaveCount(0);

  for (const { context, username } of [boris, vera]) {
    const his = await context.newPage();
    await his.goto(`/messages/${account!.username}`);
    await expect(inChat(his, post.id)).toContainText(account!.username);
    await expect(inChat(his, post.id)).toContainText('a quiet evening by the sea');
    await expect(messages(his).getByText('look at this')).toHaveCount(username === boris.username ? 1 : 0);
    await expect.poll(() => inChat(his, post.id).locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await inChat(his, post.id).click();
    await expect(his).toHaveURL(`${webUrl}/p/${post.id}`);
  }
});

test('[009-AC54] a deleted post: «Post unavailable», nothing of it', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const post = await publish(page.request, { caption: 'a secret' });
  await openWindow(page, post.id);
  await search(page).fill(boris.username);
  await person(page, boris.username).click();
  await expect(window(page).getByRole('status')).toHaveText('Sent');
  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).ok()).toBe(true);

  const his = await boris.context.newPage();
  await his.goto(`/messages/${account!.username}`);
  await expect(messages(his)).toContainText('Post unavailable');
  await expect(messages(his)).not.toContainText('a secret');
  await expect(messages(his).locator('img')).toHaveCount(0);
});

test('[009-AC55] an error: the window stays, «Try again» makes no second message; a post that is gone', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  const post = await publish(page.request);
  await openWindow(page, post.id);

  // it is saved, but the answer is lost
  await page.route(sending, async (route) => {
    await route.fetch();
    await route.fulfill({ status: 500, json: { code: 'internal', message: 'No' } });
  });
  await person(page, boris.username).click();
  await expect(window(page).getByRole('alert')).toContainText("Couldn't send. Check your connection and try again.");
  await page.unroute(sending);
  await window(page).getByRole('button', { name: 'Try again' }).click();
  await expect(window(page).getByRole('status')).toHaveText('Sent');
  expect(await textsOf(boris.request, account!.username)).toHaveLength(2);

  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).ok()).toBe(true);
  await person(page, boris.username).click();
  await expect(window(page).getByRole('alert')).toHaveText('Post unavailable');
  await expect(window(page).getByRole('button', { name: 'Try again' })).toHaveCount(0);
});

test('[009-AC64] no chats: only the field; nobody found; the list and the search fail', async ({ page }) => {
  const post = await publish(page.request);
  await openWindow(page, post.id);
  // «Close» and «Add to your story», nobody to send it to
  await expect(window(page).getByRole('button')).toHaveCount(2);
  await search(page).fill('nobody.has.this');
  await expect(window(page).getByText('No such username')).toBeVisible();

  await page.route('**/api/search*', (route) => route.fulfill({ status: 500, json: { code: 'internal', message: 'No' } }));
  await search(page).fill('somebody');
  await expect(window(page).getByText(loadError)).toBeVisible();
  await page.route(/\/api\/chats$/, (route) => route.fulfill({ status: 500, json: { code: 'internal', message: 'No' } }));
  await openWindow(page, post.id);
  await expect(window(page).getByText(loadError)).toBeVisible();
  await page.unroute(/\/api\/chats$/);
  await window(page).getByRole('button', { name: 'Try again' }).click();
  await expect(window(page).getByText(loadError)).toHaveCount(0);
});

test('[009-AC64] the list in the window waits for a sleeping server', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  const post = await publish(page.request);
  await page.clock.install();
  await page.route('**/api/chats/news', (route) => route.abort());
  await page.goto(`/p/${post.id}`);
  await expect(page.getByRole('button', { name: 'Send in a chat' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  const server = await sleepingServer(page);
  await page.getByRole('button', { name: 'Send in a chat' }).click();
  await expect.poll(() => server.count('GET /api/chats')).toBe(1);
  await expect(window(page).getByRole('status', { name: 'Loading' })).toBeVisible();

  await page.clock.fastForward(5 * seconds);
  await expect(window(page).getByText(wakingText)).toBeVisible();
  await server.wake();
  await expect(person(page, boris.username)).toBeVisible();
});
