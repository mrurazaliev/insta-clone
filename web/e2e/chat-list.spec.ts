import { markRead, newPerson, sendText } from './chats';
import { expect, test, type Page } from './fixtures';

const soon = { timeout: 5000 };

const content = (page: Page) => page.getByRole('main');
const rows = (page: Page) => content(page).getByRole('listitem');

type Last = { own: boolean; kind: string; text: string | null };
const chatWith = (username: string, last: Partial<Last> = {}, unread = false) => ({
  username,
  unread,
  last: { own: false, kind: 'text', text: 'Hello', createdAt: new Date(Date.now() - 5 * 60_000).toISOString(), ...last },
});

// answers with parts of 20 of a made-up list; `fail` cuts the next answers
async function fakeList(page: Page, chats: ReturnType<typeof chatWith>[]) {
  const list = { chats, fail: false, after: [] as string[] };
  await page.route(/\/api\/chats(\?|$)/, async (route) => {
    if (list.fail) return route.fulfill({ status: 500, json: { code: 'internal', message: '' } });
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    list.after.push(after);
    const start = Number(after);
    const next = start + 20 < list.chats.length ? String(start + 20) : null;
    await route.fulfill({ json: { chats: list.chats.slice(start, start + 20), next } });
  });
  return list;
}

test('[009-AC12] the name, the beginning or the kind of the last message and its time; a click opens the chat', async ({ page }) => {
  await fakeList(page, [
    chatWith('text.of.other'),
    chatWith('own.text', { own: true, text: 'My answer' }),
    chatWith('a.photo', { kind: 'photo', text: null }),
    chatWith('own.post', { own: true, kind: 'post', text: null }),
    chatWith('a.mention', { kind: 'mention', text: null }),
    chatWith('about.story', { kind: 'story', text: 'What a story' }),
  ]);
  await page.goto('/messages');

  await expect(content(page).getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
  await expect(rows(page)).toHaveText([
    /^text\.of\.other.*Hello.*5m$/,
    /^own\.text.*You: My answer.*5m$/,
    /^a\.photo.*Photo.*5m$/,
    /^own\.post.*You: Post.*5m$/,
    /^a\.mention.*Mentioned in a story.*5m$/,
    /^about\.story.*What a story.*5m$/,
  ]);

  await rows(page).nth(1).getByRole('link').click();
  await expect(page).toHaveURL('/messages/own.text');
});

test('[009-AC12] the next parts come while the list is scrolled', async ({ page }) => {
  const list = await fakeList(page, Array.from({ length: 45 }, (_, i) => chatWith(`person${i}`)));
  await page.goto('/messages');
  await expect(rows(page)).toHaveCount(20);

  for (const count of [40, 45]) {
    await rows(page).last().scrollIntoViewIfNeeded();
    await expect(rows(page)).toHaveCount(count);
  }
  expect(new Set(list.after)).toEqual(new Set(['', '20', '40']));
});

test('[009-AC13] [009-AC14] a new message: marked, first, and so in the open list by itself', async ({ page, account, browser }) => {
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  await sendText(boris.request, account!.username, 'from Boris');
  await sendText(vera.request, account!.username, 'from Vera');
  await page.goto('/messages');
  await expect(rows(page)).toHaveText([new RegExp(vera.username), new RegExp(boris.username)]);
  await expect(rows(page).getByText('New messages')).toHaveCount(2);

  const { number } = await sendText(boris.request, account!.username, 'once more');
  await expect(rows(page).first()).toContainText('once more', soon);
  await expect(rows(page)).toHaveText([new RegExp(boris.username), new RegExp(vera.username)]);

  await markRead(page.request, boris.username, number);
  await expect(rows(page).first().getByText('New messages')).toHaveCount(0, soon);
  await expect(rows(page).last().getByText('New messages')).toHaveCount(1);
});

test('[009-AC14] a first message appears in the empty list', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await page.goto('/messages');
  await expect(content(page).getByText('Your chats will appear here.')).toBeVisible();

  await sendText(boris.request, account!.username);
  await expect(rows(page)).toHaveCount(1, soon);
});

test('[001-AC22] without internet the section still opens, with its message', async ({ page, context }) => {
  await page.goto('/reels');
  // the menu has fetched its sections in advance
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);

  await page.getByRole('navigation').getByRole('link', { name: 'Messages' }).click();

  await expect(content(page).getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'No internet connection' })).toBeVisible();
});

test('[009-AC15] without chats: the text of the empty section', async ({ page }) => {
  await page.goto('/messages');
  await expect(content(page).getByText('Your chats will appear here. Find someone to message.')).toBeVisible();
  await expect(content(page).getByRole('link', { name: 'Find people' })).toHaveAttribute('href', '/search');
});

test('[009-AC10] what was missed appears after an error of the server and without the internet', async ({ page, context, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username, 'before');
  await page.goto('/messages');
  await expect(rows(page)).toContainText(['before']);

  // the news arrives, but the list itself fails
  let failed = 0;
  await page.route(/\/api\/chats(\?|$)/, async (route) => {
    failed += 1;
    await route.fulfill({ status: 500, json: { code: 'internal', message: '' } });
  });
  await sendText(boris.request, account!.username, 'during the error');
  await expect.poll(() => failed, soon).toBeGreaterThan(0);
  // what is known stays, without an error that nobody asked for
  await expect(rows(page)).toContainText(['before']);
  await expect(content(page).getByRole('alert')).toHaveCount(0);
  await page.unroute(/\/api\/chats(\?|$)/);
  await expect(rows(page)).toContainText(['during the error'], soon);

  await context.setOffline(true);
  await sendText(boris.request, account!.username, 'without internet');
  await context.setOffline(false);
  await expect(rows(page)).toContainText(['without internet'], soon);
  await expect(rows(page)).toHaveCount(1);
});

test('[009-AC20] an error of the first part and of the next one, «Try again»', async ({ page }) => {
  // the news makes the list read itself again, and here the button has to do it
  await page.route('**/api/chats/news', (route) => route.abort());
  const list = await fakeList(page, Array.from({ length: 25 }, (_, i) => chatWith(`person${i}`)));
  list.fail = true;
  await page.goto('/messages');
  await expect(content(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  list.fail = false;
  await content(page).getByRole('button', { name: 'Try again' }).click();
  await expect(rows(page)).toHaveCount(20);

  list.fail = true;
  await rows(page).last().scrollIntoViewIfNeeded();
  await expect(content(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(rows(page)).toHaveCount(20);
  list.fail = false;
  await content(page).getByRole('button', { name: 'Try again' }).click();
  await expect(rows(page)).toHaveCount(25);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`[009-AC12] [009-AC50] the list and the number can be read, ${colorScheme}`, async ({ page }) => {
    const { lowContrast } = await import('./contrast');
    await page.emulateMedia({ colorScheme });
    await page.route('**/api/chats/news', (route) => route.fulfill({ json: { unread: 120, mark: 1 } }));
    await fakeList(page, [chatWith('a'.repeat(30), { text: 'w'.repeat(100) }, true), chatWith('boris')]);

    for (const width of [360, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/messages');
      await expect(rows(page)).toHaveCount(2);
      await expect(page.getByText('99+', { exact: true }).filter({ visible: true })).toHaveCount(1);
      expect(await lowContrast(page)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  });
}
