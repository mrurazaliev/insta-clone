import { png } from './pictures';
import { field, messages, newPerson, send } from './chats';
import { lowContrast } from './contrast';
import { expect, test, webUrl, type Page } from './fixtures';

const content = (page: Page) => page.getByRole('main');
const openNew = (page: Page) => content(page).getByRole('button', { name: 'New message' }).click();
const dialog = (page: Page) => page.getByRole('dialog', { name: 'New message' });
const to = (page: Page) => dialog(page).getByRole('textbox', { name: 'To:' });
const people = (page: Page) => dialog(page).getByRole('listitem');
const chat = (page: Page) => dialog(page).getByRole('button', { name: 'Chat', exact: true });
const search = '**/api/search?*';

const person = (username: string, name = '') => ({ username, name, avatar: null });

test('[009-AC68] people are found by the username and by the name, with a photo', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const profile = { name: `Борис ${boris.username}`, bio: '' };
  expect((await boris.request.patch(`${webUrl}/api/profiles`, { data: profile })).ok()).toBe(true);
  const photo = { data: png(300, 300), headers: { 'Content-Type': 'image/png' } };
  expect((await boris.request.put(`${webUrl}/api/avatar`, photo)).ok()).toBe(true);

  await page.goto('/messages');
  await openNew(page);
  await expect(to(page)).toBeFocused();
  for (const text of [`@${boris.username.slice(0, -1)}`, `борис ${boris.username}`]) {
    await to(page).fill(text);
    const row = people(page).filter({ hasText: boris.username });
    await expect(row).toContainText(`Борис ${boris.username}`);
    await expect(row.locator('img')).toHaveJSProperty('complete', true);
  }

  await to(page).fill(account!.username);
  await expect(dialog(page).getByText('No results')).toBeVisible();
});

test('[009-AC68] [009-AC70] the middle of a username is not its beginning', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.goto('/messages');
  await openNew(page);
  await to(page).fill(boris.username);
  await expect(people(page)).toHaveCount(1);
  await to(page).fill(boris.username.slice(1));
  await expect(dialog(page).getByText('No results')).toBeVisible();
});

test('[009-AC45] the search tells the username, the name and a link to the photo, and nothing else', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.goto('/messages');
  await openNew(page);
  const answer = page.waitForResponse(search);
  await to(page).fill(boris.username);
  expect(await (await answer).json()).toEqual({ people: [{ username: boris.username, name: '', avatar: null }], more: false });
});

test('[009-AC69] one is chosen, another takes the place, and the chat opens', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.route(search, (route) => route.fulfill({ json: { people: [person('anna', 'Anna'), person(boris.username, 'Barbara')], more: false } }));
  await page.goto('/messages');
  await openNew(page);
  await expect(chat(page)).toBeDisabled();
  await to(page).fill('a');
  const choose = (name: string) => people(page).filter({ hasText: name }).getByRole('button');

  await choose('anna').click();
  await expect(choose('anna')).toHaveAttribute('aria-pressed', 'true');
  await choose(boris.username).click();
  await expect(choose('anna')).toHaveAttribute('aria-pressed', 'false');
  await expect(choose(boris.username)).toHaveAttribute('aria-pressed', 'true');

  // another text: the choice is not seen any more, so it is gone
  await to(page).fill('b');
  await expect(chat(page)).toBeDisabled();
  await choose(boris.username).click();
  await chat(page).click();

  await expect(page).toHaveURL(`/messages/${boris.username}`);
  await expect(dialog(page)).toHaveCount(0);
  await expect(content(page).getByText('No messages yet. Write the first one.')).toBeVisible();
  expect(await (await boris.request.get(`${webUrl}/api/chats`)).json()).toEqual({ chats: [], next: null });

  await field(page).fill('Hello');
  await send(page).click();
  await expect(messages(page)).toHaveCount(1);
  await page.goBack();
  await expect(page).toHaveURL('/messages');
  await expect(dialog(page)).toHaveCount(0);
});

test('[009-AC71] the search is shown, an error has «Try again», the text stays', async ({ page }) => {
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route(search, async (route) => {
    await held;
    await route.fulfill({ status: 500, json: { code: 'internal', message: '' } });
  });
  await page.goto('/messages');
  await openNew(page);
  await to(page).fill('anna');
  await expect(dialog(page).getByRole('status', { name: 'Loading' })).toBeVisible();
  await expect(dialog(page).getByText('No results')).toHaveCount(0);

  answer();
  const again = dialog(page).getByRole('button', { name: 'Try again' });
  await expect(again).toBeVisible();
  await expect(to(page)).toHaveValue('anna');

  await page.unroute(search);
  await page.route(search, (route) => route.fulfill({ json: { people: [person('anna')], more: false } }));
  await again.click();
  await expect(people(page)).toHaveCount(1);
  await expect(to(page)).toHaveValue('anna');
});

for (const [name, close] of [
  ['the cross', (page: Page) => dialog(page).getByRole('button', { name: 'Close' }).click()],
  ['«Back»', (page: Page) => page.evaluate(() => history.back())],
] as const) {
  test(`[009-AC69] ${name} closes the window and stays in the section`, async ({ page }) => {
    await page.goto('/explore');
    await page.goto('/messages');
    // twice: it opens empty again
    for (let i = 0; i < 2; i++) {
      await openNew(page);
      await expect(to(page)).toHaveValue('');
      await to(page).fill('anna');
      await close(page);
      await expect(dialog(page)).toHaveCount(0);
      await expect(page).toHaveURL('/messages');
    }
    await page.goBack();
    await expect(page).toHaveURL('/explore');
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`[009-AC68] the window can be read and fits, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.route(search, (route) =>
      route.fulfill({ json: { people: [person('a'.repeat(30), 'W'.repeat(64)), ...Array.from({ length: 19 }, (_, i) => person(`anna${i}`, 'Anna'))], more: false } }),
    );
    for (const width of [360, 1920]) {
      await page.setViewportSize({ width, height: 640 });
      await page.goto('/messages');
      await openNew(page);
      await to(page).fill('a');
      await expect(people(page)).toHaveCount(20);
      await people(page).first().getByRole('button').click();
      await expect(chat(page)).toBeInViewport({ ratio: 1 });
      expect(await lowContrast(page)).toEqual([]);
      expect(await dialog(page).evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    }
  });
}
