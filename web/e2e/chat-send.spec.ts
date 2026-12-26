import { field, messages, newPerson, send, sendText, textsOf } from './chats';
import { expect, test, type Page } from './fixtures';

const failed = "Couldn't send. Check your connection and try again.";
const content = (page: Page) => page.getByRole('main');
const sending = '**/api/chats/with/*/messages';

const openWith = async (page: Page, username: string) => {
  await page.goto(`/messages/${username}`);
  await expect(field(page)).toBeVisible();
};

test('[009-AC5] a sent message is the last one, the field is empty', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  for (let i = 0; i < 40; i++) await sendText(boris.request, account!.username, `message ${i}`);
  await openWith(page, boris.username);
  await expect(messages(page)).toHaveCount(30);
  // also when the person was reading old ones
  await content(page).getByRole('log').hover();
  await page.mouse.wheel(0, -20_000);
  await expect(messages(page)).toHaveCount(40);

  await field(page).fill('  My answer\nin two lines  ');
  await send(page).click();

  await expect(messages(page).last()).toContainText('My answer\nin two lines');
  await expect(messages(page).last()).toBeInViewport({ ratio: 1 });
  await expect(field(page)).toHaveValue('');
  await expect(field(page)).toBeFocused();
  await expect(messages(page)).toHaveCount(41);
  expect((await textsOf(boris.request, account!.username)).at(-1)).toBe('My answer\nin two lines');
});

test('[009-AC6] spaces are not sent; a long text is not cut and not sent', async ({ page, browser }) => {
  await openWith(page, (await newPerson(browser)).username);
  await expect(send(page)).toBeDisabled();
  await field(page).fill(' \n ');
  await expect(send(page)).toBeDisabled();

  await field(page).fill('👍'.repeat(2201));
  await expect(content(page).getByText('No more than 2,200 characters')).toBeVisible();
  await expect(send(page)).toBeDisabled();
  await expect(field(page)).toHaveValue('👍'.repeat(2201));

  await field(page).fill('👍'.repeat(2200));
  await send(page).click();
  await expect(messages(page)).toHaveCount(1);
});

test('[009-AC16] while it is sent: shown, not sent twice, the text cannot be changed', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  let sent = 0;
  await page.route(sending, async (route) => {
    sent += 1;
    await held;
    await route.fallback();
  });
  await openWith(page, boris.username);
  await field(page).fill('Hello');
  await send(page).dblclick();

  await expect(send(page)).toBeDisabled();
  await expect(send(page)).toHaveAttribute('aria-busy', 'true');
  await expect(field(page)).toHaveJSProperty('readOnly', true);
  await expect(field(page)).toHaveValue('Hello');

  answer();
  await expect(messages(page)).toHaveCount(1);
  await expect(field(page)).toHaveJSProperty('readOnly', false);
  expect(sent).toBe(1);
  expect(await textsOf(boris.request, account!.username)).toEqual(['Hello']);
});

for (const [name, text, status, code] of [
  ['[009-AC17] an error of the server', failed, 500, 'internal'],
  ['[009-AC22] too many messages', 'Too many requests. Try again later.', 429, 'too_many_requests'],
] as const) {
  test(`${name} is said, and the text stays`, async ({ page, browser }) => {
    await page.route(sending, (route) => route.fulfill({ status, json: { code, message: '' } }));
    await openWith(page, (await newPerson(browser)).username);
    await field(page).fill('Hello');
    await send(page).click();

    await expect(content(page).getByRole('alert')).toHaveText(text);
    await expect(field(page)).toHaveValue('Hello');
    await expect(messages(page)).toHaveCount(0);

    await page.unroute(sending);
    await send(page).click();
    await expect(messages(page)).toHaveCount(1);
    await expect(content(page).getByRole('alert')).toHaveCount(0);
  });
}

test('[009-AC17] the connection is lost while it is sent', async ({ page, context, browser }) => {
  await openWith(page, (await newPerson(browser)).username);
  // the request never gets an answer
  await page.route(sending, () => {});
  await field(page).fill('Hello');
  await send(page).click();
  await expect(field(page)).toHaveJSProperty('readOnly', true);
  await context.setOffline(true);

  await expect(content(page).getByRole('alert')).toHaveText("Connection lost. Try again when you're back online.");
  await expect(field(page)).toHaveValue('Hello');
});

// the server saves the message, but the page does not hear about it
const loseAnswer = (page: Page) =>
  page.route(sending, async (route) => {
    await route.fetch();
    await route.abort();
  });

test('[009-AC18] a lost answer: the message appears by itself, the error and the text go away', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await openWith(page, boris.username);
  await loseAnswer(page);
  await field(page).fill('Hello');
  await send(page).click();

  await expect(messages(page)).toHaveCount(1, { timeout: 8000 });
  await expect(field(page)).toHaveValue('');
  await expect(content(page).getByRole('alert')).toHaveCount(0);
  expect(await textsOf(boris.request, account!.username)).toEqual(['Hello']);
});

test('[009-AC18] a lost answer, sent again at once: one message; the same words later are another one', async ({
  page,
  account,
  browser,
}) => {
  const boris = await newPerson(browser);
  // the news is silent, so the message does not appear by itself
  await page.route('**/api/chats/news', (route) => route.abort());
  await openWith(page, boris.username);
  await loseAnswer(page);
  await field(page).fill('Hello');
  await send(page).click();
  await expect(content(page).getByRole('alert')).toHaveText(failed);
  await expect(field(page)).toHaveValue('Hello');

  await page.unroute(sending);
  await send(page).click();
  await expect(messages(page)).toHaveCount(1);
  await expect(field(page)).toHaveValue('');
  expect(await textsOf(boris.request, account!.username)).toEqual(['Hello']);

  await field(page).fill('Hello');
  await send(page).click();
  await expect(messages(page)).toHaveCount(2);
  expect(await textsOf(boris.request, account!.username)).toEqual(['Hello', 'Hello']);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`[009-AC5] the chat and its field can be read, ${colorScheme}`, async ({ page, account, browser }) => {
    const { lowContrast } = await import('./contrast');
    await page.emulateMedia({ colorScheme });
    const boris = await newPerson(browser);
    await sendText(boris.request, account!.username, 'w'.repeat(300));
    await sendText(page.request, boris.username, 'An answer');
    for (const width of [360, 1920]) {
      await page.setViewportSize({ width, height: 700 });
      await openWith(page, boris.username);
      await expect(messages(page)).toHaveCount(2);
      await expect(field(page)).toBeInViewport({ ratio: 1 });
      await expect(send(page)).toBeInViewport({ ratio: 1 });
      expect(await lowContrast(page)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  });
}
