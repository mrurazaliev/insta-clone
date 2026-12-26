import { messages, newPerson, sendText } from './chats';
import { expect, prefer, test, type Page } from './fixtures';
import { sleepingServer, wakingText } from './sleeping-server';

const reaction = '**/api/messages/*/reaction';
const usual = ['❤️', '😂', '😮', '😢', '😡', '👍'];
const seconds = 1000;

const openPicker = (page: Page) => messages(page).last().getByRole('button', { name: 'React', exact: true }).click();
const picker = (page: Page) => page.getByRole('dialog', { name: 'React' });
const mine = (page: Page, emoji: string) => messages(page).last().getByRole('button', { name: `React ${emoji}`, exact: true });
const theirs = (page: Page, emoji: string) => messages(page).last().getByText(new RegExp(`${emoji}$`));

async function react(page: Page, emoji: string) {
  await openPicker(page);
  await picker(page).getByRole('button', { name: emoji, exact: true }).click();
}

// the chat with a message from the other person
async function openChat(page: Page, other: Awaited<ReturnType<typeof newPerson>>, me: string) {
  await sendText(other.request, me);
  await page.goto(`/messages/${other.username}`);
  await expect(messages(page)).toHaveCount(1);
}

test('[009-AC29] [009-AC30] [009-AC31] a reaction is seen by both, replaced and removed', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris, account!.username);
  const his = await boris.context.newPage();
  await his.goto(`/messages/${account!.username}`);
  await expect(messages(his)).toHaveCount(1);

  await openPicker(page);
  await expect(picker(page).getByRole('button')).toHaveText([...usual, '']);
  await expect(picker(page).getByRole('textbox', { name: 'Another emoji' })).toBeVisible();
  await picker(page).getByRole('button', { name: '😂' }).click();
  await expect(picker(page)).toHaveCount(0);
  await expect(mine(page, '😂')).toBeVisible();
  await expect(theirs(his, '😂')).toBeVisible();

  // his own message can have one too, both are shown
  await react(his, '👍');
  await expect(mine(his, '👍')).toBeVisible();
  await expect(theirs(page, '👍')).toBeVisible();

  await react(page, '❤️');
  await expect(mine(page, '❤️')).toBeVisible();
  await expect(mine(page, '😂')).toHaveCount(0);
  await expect(theirs(his, '❤️')).toBeVisible();
  await expect(theirs(his, '😂')).toHaveCount(0);

  await mine(page, '❤️').click();
  await expect(mine(page, '❤️')).toHaveCount(0);
  await expect(theirs(his, '❤️')).toHaveCount(0);
  await expect(mine(his, '👍')).toBeVisible();
});

test('[009-AC30] [009-AC32] any other emoji is typed, and only one', async ({ page, account, browser }) => {
  await openChat(page, await newPerson(browser), account!.username);
  let sent = 0;
  await page.route(reaction, (route) => ((sent += 1), route.fallback()));

  await openPicker(page);
  const other = picker(page).getByRole('textbox', { name: 'Another emoji' });
  for (const text of ['', 'ok', '😂😂']) {
    await other.fill(text);
    await other.press('Enter');
    await expect(picker(page).getByText('Enter one emoji')).toBeVisible();
  }
  expect(sent).toBe(0);

  await other.fill('👍🏽');
  await expect(picker(page).getByText('Enter one emoji')).toHaveCount(0);
  await other.press('Enter');
  await expect(mine(page, '👍🏽')).toBeVisible();
  await page.reload();
  await expect(mine(page, '👍🏽')).toBeVisible();
});

for (const [name, text, status, code] of [
  ['[009-AC33] an error of the server', "Couldn't save. Try again.", 500, 'internal'],
  ['[009-AC22] too many reactions', 'Too many requests. Try again later.', 429, 'too_many_requests'],
] as const) {
  test(`${name} is said, and the earlier reaction comes back`, async ({ page, account, browser }) => {
    await openChat(page, await newPerson(browser), account!.username);
    await react(page, '😂');
    await expect(mine(page, '😂')).toBeEnabled();

    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    await page.route(reaction, async (route) => {
      await held;
      await route.fulfill({ status, json: { code, message: 'No' } });
    });
    await react(page, '❤️');
    await expect(mine(page, '❤️')).toBeVisible();
    answer();
    await expect(messages(page).getByRole('alert')).toHaveText(text);
    await expect(mine(page, '😂')).toBeVisible();

    // removing it fails too
    await mine(page, '😂').click();
    await expect(messages(page).getByRole('alert')).toHaveText(text);
    await expect(mine(page, '😂')).toBeVisible();
  });
}

test('[009-AC37] a reaction to a deleted message: «Message deleted», and the message goes', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username, 'stays');
  await sendText(boris.request, account!.username, 'goes');
  await page.goto(`/messages/${boris.username}`);
  await expect(messages(page)).toHaveCount(2);
  await page.route(reaction, (route) => route.fulfill({ status: 404, json: { code: 'not_found', message: 'Not found' } }));

  await react(page, '❤️');
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Message deleted');
  await expect(messages(page)).toHaveCount(1);
  await expect(messages(page)).toContainText('stays');
});

for (const wakes of [true, false]) {
  test(`[009-AC19] a reaction on a sleeping server: ${wakes ? 'saved once when it wakes up' : 'an error after 90 seconds, never saved later'}`, async ({
    page,
    account,
    browser,
  }) => {
    await page.clock.install();
    // an answer on its way would show an awake server after the time has moved: no news, and what was read is saved first
    await page.route('**/api/chats/news', (route) => route.abort());
    const read = page.waitForResponse('**/api/chats/with/*/read');
    await openChat(page, await newPerson(browser), account!.username);
    await read;
    const server = await sleepingServer(page);
    await page.clock.fastForward(16 * 60 * seconds);
    await react(page, '❤️');
    await expect.poll(() => server.count('GET /api/health')).toBe(1);
    const saved = () => server.requests.filter((request) => request.startsWith('PUT') && request.endsWith('/reaction')).length;

    await page.clock.fastForward((wakes ? 5 : 91) * seconds);
    if (wakes) {
      await expect(messages(page).getByText(wakingText)).toBeVisible();
      expect(saved()).toBe(0);
      await server.wake();
      await expect(messages(page).getByText(wakingText)).toHaveCount(0);
      await expect(mine(page, '❤️')).toBeEnabled();
      expect(saved()).toBe(1);
    } else {
      await expect(messages(page).getByRole('alert')).toHaveText("Couldn't save. Try again.");
      await expect(mine(page, '❤️')).toHaveCount(0);
      await server.wake();
      await page.clock.fastForward(10 * seconds);
      expect(saved()).toBe(0);
    }
  });
}

test('[009-AC30] the six emoji and the field fit the narrowest screen', async ({ page, account, browser }) => {
  await prefer(page.request, { locale: 'ru' });
  await page.setViewportSize({ width: 360, height: 640 });
  await openChat(page, await newPerson(browser), account!.username);
  await messages(page).last().getByRole('button', { name: 'Поставить реакцию', exact: true }).click();

  const window = page.getByRole('dialog', { name: 'Поставить реакцию' });
  await expect(window).toBeInViewport({ ratio: 1 });
  for (const emoji of usual) await expect(window.getByRole('button', { name: emoji })).toBeInViewport({ ratio: 1 });
  await expect(window.getByRole('textbox')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});
