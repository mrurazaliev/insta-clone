import { messages, newPerson } from './chats';
import { expect, test, webUrl, type APIRequestContext, type Page } from './fixtures';
import { newAuthor, publishStory } from './stories';

const sending = '**/api/chats/with/*/messages';

const viewer = (page: Page, author: string) => page.getByRole('dialog', { name: `${author}'s stories` });
const panel = (page: Page) => page.getByRole('dialog', { name: 'Message the author' });
const field = (page: Page) => panel(page).getByRole('textbox', { name: 'Message about a story' });
const storyIn = (page: Page, author: string) => messages(page).last().getByRole('button', { name: `${author}'s story` });
const shown = (page: Page) => page.locator('[data-state=ready]:not([hidden])').first();

const said = async (request: APIRequestContext, name: string) => {
  const { messages } = (await (await request.get(`${webUrl}/api/chats/with/${name}`)).json()) as { messages: { kind: string; text: string }[] };
  return messages.map(({ kind, text }) => [kind, text]);
};

async function openField(page: Page, author: string) {
  await page.goto(`/stories/${author}`);
  await expect(shown(page)).toBeVisible();
  await page.getByRole('button', { name: 'Message the author' }).click();
  await expect(field(page)).toBeFocused();
}

test('[009-AC56] [009-AC57] [009-AC66] [009-AC67] a text from the viewer stands in the chat with the Story', async ({ page, account, playwright }) => {
  const anna = await newAuthor(playwright);
  await openField(page, anna.username);
  // the Story would be over by now
  await page.waitForTimeout(6000);
  await field(page).fill('what a sky');
  await field(page).press('Enter');
  await expect(panel(page)).toHaveCount(0);
  await expect(viewer(page, anna.username)).toBeVisible();
  expect(await said(anna.request, account!.username)).toEqual([['story', 'what a sky']]);

  // it is watched already, so only the author can open it from the chat
  await page.goto(`/messages/${anna.username}`);
  await expect(messages(page)).toContainText('Message about a story');
  await expect(messages(page)).toContainText('Story unavailable');
  await expect(messages(page)).toContainText('what a sky');
  await expect(storyIn(page, anna.username)).toHaveCount(0);
  const { messages: hers } = await (await anna.request.get(`${webUrl}/api/chats/with/${account!.username}`)).json();
  expect(hers[0].story).toEqual({ author: anna.username });
  await expect(messages(page).locator('img')).toHaveCount(0);
});

test('[009-AC58] an empty and a long text, an error, and leaving the text', async ({ page, account, playwright }) => {
  const anna = await newAuthor(playwright);
  await openField(page, anna.username);
  const send = panel(page).getByRole('button', { name: 'Send' });
  await expect(send).toBeDisabled();
  await field(page).fill('a'.repeat(2201));
  await expect(panel(page).getByText('No more than 2,200 characters')).toBeVisible();
  await expect(send).toBeDisabled();

  // it is saved, but the answer is lost
  await field(page).fill('once');
  await page.route(sending, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await send.click();
  await expect(panel(page).getByRole('alert')).toHaveText("Couldn't send. Check your connection and try again.");
  await expect(field(page)).toHaveValue('once');
  await page.unroute(sending);

  const question = page.getByRole('alertdialog', { name: /^Discard changes\?/ });
  await page.keyboard.press('Escape');
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(field(page)).toHaveValue('once');

  await send.click();
  await expect(panel(page)).toHaveCount(0);
  expect(await said(anna.request, account!.username)).toEqual([['story', 'once']]);

  await page.getByRole('button', { name: 'Message the author' }).click();
  await field(page).fill('never sent');
  await page.goBack();
  await question.getByRole('button', { name: 'Discard' }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(viewer(page, anna.username)).toBeVisible();
  expect(await said(anna.request, account!.username)).toHaveLength(1);
});

test('[009-AC65] the Story was deleted meanwhile: «Story unavailable», the text stays', async ({ page, account, playwright }) => {
  const anna = await newAuthor(playwright);
  await openField(page, anna.username);
  await field(page).fill('too late');
  expect((await anna.request.delete(`${webUrl}/api/stories/${anna.stories[0]!.id}`)).ok()).toBe(true);
  await field(page).press('Enter');

  await expect(panel(page).getByRole('alert')).toHaveText('Story unavailable');
  await expect(panel(page).getByRole('button', { name: 'Try again' })).toHaveCount(0);
  await expect(field(page)).toHaveValue('too late');
  expect(await said(anna.request, account!.username)).toEqual([]);
});

test('[009-AC60] [009-AC61] [009-AC62] a mention opens only its Story, again and again, until it is deleted', async ({ page, account, playwright }) => {
  const anna = await newAuthor(playwright);
  const { id } = await publishStory(anna.request, { mentions: [{ username: account!.username, x: 50, y: 50 }] });
  await page.goto(`/messages/${anna.username}`);
  await expect(messages(page)).toContainText('Mentioned in a story');

  for (const way of ['by itself', 'by Escape']) {
    await storyIn(page, anna.username).click();
    await expect(viewer(page, anna.username)).toBeVisible();
    await expect(shown(page)).toBeVisible();
    if (way === 'by Escape') await page.keyboard.press('Escape');
    // after the only Story the viewer closes, and the chat is there
    await expect(viewer(page, anna.username)).toHaveCount(0, { timeout: 10_000 });
    await expect(page).toHaveURL(`/messages/${anna.username}`);
  }

  // the other Story of the author was not touched, this one is in no other place
  const { stories } = await (await page.request.get(`${webUrl}/api/stories?author=${anna.username}`)).json();
  expect(stories.map((story: { id: string }) => story.id)).toEqual([anna.stories[0]!.id]);

  // deleted while the chat is open, then read anew
  expect((await anna.request.delete(`${webUrl}/api/stories/${id}`)).ok()).toBe(true);
  await storyIn(page, anna.username).click();
  await expect(viewer(page, anna.username).getByText('Story unavailable')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(messages(page)).toContainText('Story unavailable');
  await expect(storyIn(page, anna.username)).toHaveCount(0);
});

test('[009-AC60] [009-AC73] the author opens their own Story from the small window', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const { id } = await publishStory(page.request);
  const sent = await boris.request.post(`${webUrl}/api/chats/with/${account!.username}/messages`, {
    data: { requestId: crypto.randomUUID(), story: id, text: 'nice' },
  });
  expect(sent.status()).toBe(201);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/reels');
  await page.getByRole('button', { name: /^Messages/ }).click();
  await page.getByRole('button', { name: new RegExp(boris.username) }).click();
  await page.getByRole('button', { name: `${account!.username}'s story` }).click();

  await expect(viewer(page, account!.username).getByRole('button', { name: /^Seen by/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Message the author' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(viewer(page, account!.username)).toHaveCount(0);
  await expect(page.getByRole('button', { name: `${account!.username}'s story` })).toBeVisible();
});
