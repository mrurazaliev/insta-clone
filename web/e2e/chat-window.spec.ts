import { newPerson, sendText, textsOf } from './chats';
import { lowContrast } from './contrast';
import { expect, test, webUrl, type Page } from './fixtures';

const soon = { timeout: 5000 };
const wide = { width: 1280, height: 720 };

const opener = (page: Page) => page.getByRole('button', { name: /^Messages/ });
const chats = (page: Page) => page.getByRole('region', { name: 'Messages' });
const button = (page: Page, name: string) => chats(page).getByRole('button', { name, exact: true });
const rows = (page: Page) => chats(page).getByRole('listitem');
const field = (page: Page) => chats(page).getByRole('textbox', { name: 'Message…' });
const question = (page: Page) => page.getByRole('alertdialog', { name: "Discard changes? If you leave, they won't be saved." });
const answer = (page: Page, name: 'Discard' | 'Cancel') => question(page).getByRole('button', { name, exact: true }).click();
const menu = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).click();

const seenTo = async (other: Awaited<ReturnType<typeof newPerson>>, me: string) =>
  ((await (await other.request.get(`${webUrl}/api/chats/with/${me}`)).json()) as { seenTo: number }).seenTo;

test.beforeEach(({ page }) => page.setViewportSize(wide));

test('[009-AC72] the button with the number in every section opens a window, the page stays and works', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username, 'Hello');

  for (const path of ['/', '/search', '/explore', '/reels', '/notifications', '/profile']) {
    await page.goto(path);
    await expect(opener(page)).toContainText('1');
    await opener(page).click();
    await expect(rows(page)).toContainText([boris.username]);
    await button(page, 'Close').click();
    await expect(chats(page)).toHaveCount(0);
    await expect(opener(page)).toBeFocused();
  }

  // the window stays open while the page below changes
  await opener(page).click();
  const { x, y, width, height } = (await chats(page).boundingBox())!;
  expect([x + width, y + height].map(Math.round)).toEqual([wide.width - 24, wide.height - 24]);
  await menu(page, 'Explore');
  await expect(page).toHaveURL('/explore');
  await expect(rows(page)).toHaveCount(1);
});

test('[009-AC73] a chat inside the window: read, written, back to the list, then the full page', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const { number } = await sendText(boris.request, account!.username, 'Hello');
  await page.goto('/explore');
  await opener(page).click();
  await rows(page).getByRole('button').click();

  await expect(page).toHaveURL('/explore');
  await expect(chats(page).getByRole('log').getByText('Hello')).toBeVisible();
  await expect.poll(() => seenTo(boris, account!.username)).toBe(number);
  await field(page).fill('An answer');
  await button(page, 'Send').click();
  await expect(rows(page)).toHaveCount(2);
  await sendText(boris.request, account!.username, 'And more');
  await expect(rows(page).last()).toContainText('And more', soon);
  expect(await textsOf(boris.request, account!.username)).toEqual(['Hello', 'An answer', 'And more']);

  await button(page, 'Back').click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('And more');
  await rows(page).getByRole('button').click();
  await button(page, 'Open full page').click();
  await expect(page).toHaveURL(`/messages/${boris.username}`);
  await expect(page.getByRole('main').getByText('An answer')).toBeVisible();
  // it was moved to the page, so it is not open any more
  await menu(page, 'Explore');
  await expect(opener(page)).toBeVisible();
});

test('[009-AC73] «New message» inside the window, and the same on the full page', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.goto('/explore');
  await opener(page).click();
  await button(page, 'New message').click();
  await button(page, 'Back').click();
  await button(page, 'New message').click();
  await chats(page).getByRole('textbox', { name: 'To:' }).fill(boris.username);
  await rows(page).getByRole('button').click();
  await button(page, 'Chat').click();
  await expect(chats(page).getByText('No messages yet. Write the first one.')).toBeVisible();
  await expect(page).toHaveURL('/explore');

  await button(page, 'Back').click();
  await button(page, 'Open full page').click();
  await expect(page).toHaveURL('/messages');
  await expect(page.getByRole('main').getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();

  await menu(page, 'Explore');
  await opener(page).click();
  await button(page, 'New message').click();
  await button(page, 'Open full page').click();
  const dialog = page.getByRole('dialog', { name: 'New message' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL('/messages');
  await page.reload();
  await expect(page.getByRole('main').getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test('[009-AC74] no chats: a text in the window', async ({ page }) => {
  await page.goto('/explore');
  await opener(page).click();
  await expect(chats(page).getByText('Chats will appear here when you send or receive a message')).toBeVisible();
});

test('[009-AC75] neither the window nor its button on a narrow screen and in «Messages»', async ({ page, browser }) => {
  const { username } = await newPerson(browser);
  await page.goto('/explore');
  await opener(page).click();
  await expect(chats(page)).toBeVisible();
  await page.setViewportSize({ ...wide, width: 1279 });
  await expect(chats(page)).toBeHidden();
  await expect(opener(page)).toHaveCount(0);

  for (const path of ['/messages', `/messages/${username}`]) {
    await page.setViewportSize(wide);
    await page.goto(path);
    await expect(page.getByRole('main').getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
    await expect(opener(page)).toHaveCount(0);
    await expect(chats(page)).toHaveCount(0);
  }
  await page.setViewportSize({ ...wide, width: 1279 });
  await page.goto('/explore');
  await expect(opener(page)).toHaveCount(0);
});

test('[009-AC21] an unsent text in the window: asked before it is lost, kept when the page changes', async ({ page, browser }) => {
  const { username } = await newPerson(browser);
  await page.goto('/explore');
  const openChat = async () => {
    await button(page, 'New message').click();
    await chats(page).getByRole('textbox', { name: 'To:' }).fill(username);
    await rows(page).getByRole('button').click();
    await button(page, 'Chat').click();
  };
  await opener(page).click();
  await openChat();
  await field(page).fill('not sent');

  // the window stays, so there is nothing to ask
  await menu(page, 'Messages');
  await expect(page).toHaveURL('/messages');
  await expect(question(page)).toHaveCount(0);
  await menu(page, 'Reels');
  await expect(field(page)).toHaveValue('not sent');
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL('/explore');
  await expect(field(page)).toHaveValue('not sent');
  expect(await page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(true);

  for (const name of ['Close', 'Back', 'Open full page']) {
    await button(page, name).click();
    await answer(page, 'Cancel');
    await expect(field(page)).toHaveValue('not sent');
  }
  await button(page, 'Back').click();
  await answer(page, 'Discard');
  await expect(button(page, 'New message')).toBeVisible();
  await expect(page).toHaveURL('/explore');

  await openChat();
  await expect(field(page)).toHaveValue('');
  await button(page, 'Close').click();
  await expect(chats(page)).toHaveCount(0);
});

test('[009-AC40] a chat in a window that is not shown is not read', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const { number } = await sendText(boris.request, account!.username, 'Hello');
  await page.goto('/explore');
  await opener(page).click();
  await rows(page).getByRole('button').click();
  await expect.poll(() => seenTo(boris, account!.username)).toBe(number);

  await menu(page, 'Messages');
  await expect(chats(page)).toBeHidden();
  const next = await sendText(boris.request, account!.username, 'Not seen');
  await expect(page.getByRole('main').getByText('Not seen')).toBeVisible(soon);
  await page.waitForTimeout(1500);
  expect(await seenTo(boris, account!.username)).toBeLessThan(next.number);

  await menu(page, 'Reels');
  await expect(chats(page).getByText('Not seen')).toBeInViewport();
  await expect.poll(() => seenTo(boris, account!.username)).toBeGreaterThanOrEqual(next.number);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`[009-AC72] the window can be read, ${colorScheme}`, async ({ page, account, browser }) => {
    await page.emulateMedia({ colorScheme });
    const boris = await newPerson(browser);
    await sendText(boris.request, account!.username, 'w'.repeat(300));
    await page.goto('/reels');
    await expect(opener(page)).toContainText('1');
    expect(await lowContrast(page)).toEqual([]);
    await opener(page).click();
    await expect(rows(page)).toHaveCount(1);
    expect(await lowContrast(page)).toEqual([]);
    await rows(page).getByRole('button').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(field(page)).toBeInViewport({ ratio: 1 });
    expect(await lowContrast(page)).toEqual([]);
    expect(await chats(page).evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  });
}
