import { newPerson, sendText, setHidden } from './chats';
import { expect, test, webUrl, type APIRequestContext, type Page } from './fixtures';

const soon = { timeout: 5000 };

const content = (page: Page) => page.getByRole('main');
const messages = (page: Page) => content(page).getByRole('log').getByRole('listitem');
const scroller = (page: Page) => content(page).getByRole('log');
const message = (page: Page, text: string) => messages(page).filter({ has: page.getByText(text, { exact: true }) });

type Person = Awaited<ReturnType<typeof newPerson>>;

// «message 1» … «message N», by turns, so that nobody reaches the limit
async function talk(mine: APIRequestContext, me: string, other: Person, count: number) {
  for (let i = 1; i <= count; i++) {
    if (i % 2) await sendText(other.request, me, `message ${i}`);
    else await sendText(mine, other.username, `message ${i}`);
  }
}

// how far the person has read, as the other one learns it
async function seenTo(other: Person, me: string) {
  const res = await other.request.get(`${webUrl}/api/chats/with/${me}`);
  return ((await res.json()) as { seenTo: number }).seenTo;
}

const wheelUp = async (page: Page) => {
  await scroller(page).hover();
  await page.mouse.wheel(0, -20_000);
};

test('[009-AC2] the name and the last messages, new ones below; capital letters do not matter', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await talk(page.request, account!.username, boris, 32);

  await page.goto(`/messages/${boris.username.toUpperCase()}`);

  await expect(content(page).getByRole('heading', { name: boris.username, exact: true })).toBeVisible();
  await expect(messages(page).last()).toContainText('message 32');
  await expect(messages(page).last()).toBeInViewport({ ratio: 1 });
  await expect(messages(page).nth(-2)).toContainText('message 31');
});

test('[009-AC3] nobody has such a name, or it is oneself: «Page not found»', async ({ page, account }) => {
  for (const name of ['nobody.at.all', 'a..b', account!.username]) {
    await page.goto(`/messages/${name}`);
    await expect(content(page).getByText('Page not found')).toBeVisible();
    await expect(content(page).getByRole('log')).toHaveCount(0);
  }
});

test('[009-AC4] an empty chat: a text, and the other person sees nothing', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await page.goto(`/messages/${boris.username}`);
  await expect(content(page).getByText('No messages yet. Write the first one.')).toBeVisible();

  const res = await boris.request.get(`${webUrl}/api/chats`);
  expect(await res.json()).toEqual({ chats: [], next: null });
  await sendText(boris.request, account!.username, 'the first one');
  await expect(message(page, 'the first one')).toBeInViewport(soon);
  await expect(content(page).getByText('No messages yet.')).toHaveCount(0);
});

test('[009-AC8] a new message appears by itself, once', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await talk(page.request, account!.username, boris, 30);
  await page.goto(`/messages/${boris.username}`);
  await expect(messages(page)).toHaveCount(30);

  await sendText(boris.request, account!.username, 'fresh');
  await expect(message(page, 'fresh')).toBeInViewport({ ...soon, ratio: 1 });
  await sendText(boris.request, account!.username, 'and more');
  await expect(message(page, 'and more')).toBeInViewport({ ...soon, ratio: 1 });
  await expect(messages(page)).toHaveCount(32);
});

test('[009-AC9] [009-AC11] older ones come while scrolling up, nothing twice and nothing lost; a new one moves nothing', async ({
  page,
  account,
  browser,
}) => {
  const boris = await newPerson(browser);
  await talk(page.request, account!.username, boris, 70);
  await page.goto(`/messages/${boris.username}`);
  await expect(messages(page).last()).toContainText('message 70');

  await wheelUp(page);
  await expect(message(page, 'message 20')).toHaveCount(1);
  // the place is kept when the older ones appear above
  await expect(message(page, 'message 41')).toBeInViewport();

  const place = (await message(page, 'message 41').boundingBox())!.y;
  await sendText(boris.request, account!.username, 'a new one');
  await expect(message(page, 'a new one')).toHaveCount(1, soon);
  await expect(message(page, 'a new one')).not.toBeInViewport();
  expect(Math.abs((await message(page, 'message 41').boundingBox())!.y - place)).toBeLessThan(2);

  await wheelUp(page);
  await expect(message(page, 'message 1')).toHaveCount(1);
  await expect(messages(page)).toHaveCount(71);
  const shown = await messages(page).evaluateAll((items) => items.map((item) => /message (\d+)/.exec(item.textContent!)?.[1]));
  expect(shown).toEqual([...Array.from({ length: 70 }, (_, i) => String(i + 1)), undefined]);
});

test('[009-AC10] what was missed appears: without the internet, in a hidden tab, after an error', async ({
  page,
  context,
  account,
  browser,
}) => {
  const boris = await newPerson(browser);
  const other = await newPerson(browser);
  await sendText(boris.request, account!.username, 'before');
  await page.goto(`/messages/${boris.username}`);
  await expect(message(page, 'before')).toBeVisible();

  await context.setOffline(true);
  await sendText(boris.request, account!.username, 'offline');
  await expect(message(page, 'before')).toBeVisible();
  await context.setOffline(false);
  await expect(message(page, 'offline')).toHaveCount(1, soon);

  await setHidden(page, true);
  await sendText(boris.request, account!.username, 'hidden');
  // a change in another chat changes nothing here
  await sendText(other.request, account!.username, 'not here');
  await setHidden(page, false);
  await expect(message(page, 'hidden')).toHaveCount(1, soon);

  let failed = 0;
  await page.route('**/changes?*', (route) => {
    failed += 1;
    return route.fulfill({ status: 500, json: { code: 'internal', message: '' } });
  });
  await sendText(boris.request, account!.username, 'error');
  await expect.poll(() => failed, soon).toBeGreaterThan(0);
  await expect(content(page).getByRole('alert')).toHaveCount(0);
  await page.unroute('**/changes?*');
  await expect(message(page, 'error')).toHaveCount(1, soon);

  await expect(messages(page)).toContainText(['before', 'offline', 'hidden', 'error']);
  await expect(messages(page)).toHaveCount(4);
});

test('[009-AC20] a chat and its next part that did not load: an error and «Try again»', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await talk(page.request, account!.username, boris, 40);
  const again = content(page).getByRole('button', { name: 'Try again' });
  const chat = new RegExp(`/api/chats/with/${boris.username}(\\?|$)`);
  const fail = () => page.route(chat, (route) => route.fulfill({ status: 500, json: { code: 'internal', message: '' } }));

  await fail();
  await page.goto(`/messages/${boris.username}`);
  await expect(again).toBeVisible();
  await page.unroute(chat);
  await again.click();
  await expect(messages(page)).toHaveCount(30);

  await fail();
  await wheelUp(page);
  await expect(again).toBeVisible();
  await expect(messages(page)).toHaveCount(30);
  await page.unroute(chat);
  await again.click();
  await expect(messages(page)).toHaveCount(40);
});

test('[009-AC13] an open chat is read: not marked in the list, no number in the menu', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const { number } = await sendText(boris.request, account!.username, 'Hello');
  await page.goto('/messages');
  await expect(content(page).getByText('New messages')).toHaveCount(1);

  await content(page).getByRole('listitem').getByRole('link').click();
  await expect(message(page, 'Hello')).toBeVisible();
  await expect.poll(() => seenTo(boris, account!.username)).toBe(number);
  await page.getByRole('navigation').getByRole('link', { name: /^Messages/ }).click();
  await expect(content(page).getByRole('listitem').getByRole('link')).toHaveCount(1);
  await expect(content(page).getByText('New messages')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Messages', exact: true })).toBeVisible(soon);
});

test('[009-AC40] not read in a hidden tab, nor below what is on the screen', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await talk(page.request, account!.username, boris, 40);
  await page.goto(`/messages/${boris.username}`);
  await expect.poll(() => seenTo(boris, account!.username)).toBe(39);

  await wheelUp(page);
  await expect(messages(page)).toHaveCount(40);
  await wheelUp(page);
  const { number } = await sendText(boris.request, account!.username, 'below');
  await expect(message(page, 'below')).toHaveCount(1, soon);
  await page.waitForTimeout(1000);
  expect(await seenTo(boris, account!.username)).toBe(39);

  await setHidden(page, true);
  await page.mouse.wheel(0, 40_000);
  await expect(message(page, 'below')).toBeInViewport();
  await page.waitForTimeout(1000);
  expect(await seenTo(boris, account!.username)).toBe(39);

  await setHidden(page, false);
  await expect.poll(() => seenTo(boris, account!.username)).toBe(number);
});

test('[009-AC41] a read mark that was not saved is sent again, without an error', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const { number } = await sendText(boris.request, account!.username, 'Hello');
  let failed = 0;
  await page.route('**/read', (route) => {
    failed += 1;
    return failed <= 2 ? route.fulfill({ status: 500, json: { code: 'internal', message: '' } }) : route.fallback();
  });

  await page.goto(`/messages/${boris.username}`);
  await expect.poll(() => failed).toBeGreaterThan(0);
  await expect(content(page).getByRole('alert')).toHaveCount(0);
  await expect.poll(() => seenTo(boris, account!.username), { timeout: 10_000 }).toBe(number);
  expect(failed).toBe(3);
});

test('[009-AC46] HTML, a script and an address are plain text', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const texts = ['<b>bold</b><script>window.hacked = 1</script>', '<img src=x onerror="window.hacked = 1">', 'javascript:alert(1)'];
  for (const text of texts) await sendText(boris.request, account!.username, text);

  await page.goto(`/messages/${boris.username}`);
  for (const text of texts) await expect(messages(page).getByText(text, { exact: true })).toBeVisible();
  await expect(messages(page).locator('a, b, img, script')).toHaveCount(0);
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
});
