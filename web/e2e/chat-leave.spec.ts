import { field, messages, newPerson, send } from './chats';
import { expect, test, type Page } from './fixtures';

const question = (page: Page) => page.getByRole('alertdialog', { name: "Discard changes? If you leave, they won't be saved." });
const answer = (page: Page, name: 'Discard' | 'Cancel') => question(page).getByRole('button', { name, exact: true }).click();
const menu = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true }).click();

// the chat is opened from «Explore» and the list, to see where «Back» leads
async function openChat(page: Page, username: string) {
  await page.goto('/explore');
  await page.goto(`/messages/${username}`);
  await expect(field(page)).toBeVisible();
}

// beside the list there is no arrow
async function pressArrow(page: Page) {
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.getByRole('main').getByRole('link', { name: 'Messages', exact: true }).click();
}

const ways = [
  ['a link of the menu', (page: Page) => menu(page, 'Reels'), '/reels'],
  ['the arrow', pressArrow, '/messages'],
  ['«Back»', (page: Page) => page.evaluate(() => history.back()), '/explore'],
] as const;

for (const [name, leave, to] of ways) {
  test(`[009-AC21] ${name} asks before an unsent text is lost`, async ({ page, browser }) => {
    const { username } = await newPerson(browser);
    await openChat(page, username);
    await field(page).fill('not sent');

    // twice: it asks again after «Cancel»
    for (let i = 0; i < 2; i++) {
      await leave(page);
      await expect(question(page)).toBeVisible();
      await answer(page, 'Cancel');
      await expect(question(page)).toHaveCount(0);
      await expect(field(page)).toHaveValue('not sent');
      await expect(page).toHaveURL(`/messages/${username}`);
    }

    await leave(page);
    await answer(page, 'Discard');
    await expect(page).toHaveURL(to);
  });

  test(`[009-AC21] ${name} leaves at once when there is nothing to lose`, async ({ page, browser }) => {
    const { username } = await newPerson(browser);
    await openChat(page, username);
    // sent, and typed but taken away
    await field(page).fill('sent');
    await send(page).click();
    await expect(messages(page)).toHaveCount(1);
    await field(page).fill('typed');
    await field(page).fill('');

    await leave(page);
    await expect(page).toHaveURL(to);
    await expect(question(page)).toHaveCount(0);
  });
}

test('[009-AC21] after «Discard» «Back» leads to the chat once', async ({ page, browser }) => {
  const { username } = await newPerson(browser);
  await openChat(page, username);
  await field(page).fill('not sent');
  await menu(page, 'Reels');
  await answer(page, 'Discard');
  await expect(page).toHaveURL('/reels');

  await page.goBack();
  await expect(page).toHaveURL(`/messages/${username}`);
  await expect(field(page)).toHaveValue('');
  await page.goBack();
  await expect(page).toHaveURL('/explore');
});

test('[009-AC21] closing another window over the chat asks nothing', async ({ page, browser }) => {
  await openChat(page, (await newPerson(browser)).username);
  await field(page).fill('not sent');
  await page.getByRole('button', { name: 'Create post' }).click();
  const window = page.getByRole('dialog');
  await expect(window).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(window).toHaveCount(0);
  await expect(question(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue('not sent');

  await menu(page, 'Reels');
  await expect(question(page)).toBeVisible();
});

test('[009-AC16] [009-AC21] closing the tab warns, also while it is sent; not when all is sent', async ({ page, browser }) => {
  await openChat(page, (await newPerson(browser)).username);
  const asked = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  expect(await asked()).toBe(false);
  await field(page).fill('Hello');
  expect(await asked()).toBe(true);

  let answerNow = () => {};
  const held = new Promise<void>((resolve) => (answerNow = resolve));
  await page.route('**/api/chats/with/*/messages', async (route) => {
    await held;
    await route.fallback();
  });
  await send(page).click();
  await expect(field(page)).toHaveJSProperty('readOnly', true);
  expect(await asked()).toBe(true);
  await menu(page, 'Reels');
  await expect(question(page)).toBeVisible();

  // it was sent while the question was open
  answerNow();
  await expect(question(page)).toHaveCount(0);
  await expect(messages(page)).toHaveCount(1);
  expect(await asked()).toBe(false);
});
