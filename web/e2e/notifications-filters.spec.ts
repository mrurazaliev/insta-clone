import { lowContrast } from './contrast';
import { newPerson } from './chats';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { tabTo } from './keyboard';
import { bell, main, panel, put, rows, withNumber } from './notifications';
import { publish } from './posts';
import { another, fails, follow, makePrivate } from './private';
import { publishStory } from './stories';

const soon = { timeout: 5000 };
const filters = (page: Page) => page.getByRole('group', { name: /^(Filters|Фильтры)$/ });
const choose = (page: Page, name: string) => filters(page).getByRole('button', { name, exact: true }).click();
const comment = async ({ request }: Awaited<ReturnType<typeof newPerson>>, post: string, text: string) =>
  expect((await request.post(`${webUrl}/api/posts/${post}/comments`, { data: { requestId: crypto.randomUUID(), text } })).ok()).toBe(true);

test('[034-AC1] [034-AC2] [034-AC3] [034-AC4] the filters stand over the list, each shows its own', async ({ page, account, browser }) => {
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  const post = await publish(page.request);
  await put(page.request, `profiles/${vera.username}/follow`);
  await put(boris.request, `posts/${post.id}/like`);
  await comment(vera, post.id, 'What a sea');
  await put(boris.request, `profiles/${account!.username}/follow`);

  await page.goto('/notifications');
  await expect(filters(page).getByRole('button')).toHaveText(['All', 'People you follow', 'Comments', 'Follows', 'Tags and mentions']);
  await expect(filters(page).getByRole('button', { pressed: true })).toHaveText('All');
  await expect(rows(page)).toHaveCount(3);
  await expect(main(page).getByRole('heading', { level: 2 })).toHaveText(['Today']);

  for (const [name, texts] of [
    ['Comments', [vera.username]],
    ['Follows', [boris.username]],
    ['People you follow', [vera.username]],
    ['Tags and mentions', []],
    ['All', [boris.username, vera.username, boris.username]],
  ] as const) {
    await choose(page, name);
    await expect(rows(page)).toHaveCount(texts.length);
    for (const [i, text] of texts.entries()) await expect(rows(page).nth(i)).toContainText(text);
    await expect(main(page).getByText('Nothing here yet')).toHaveCount(texts.length === 0 ? 1 : 0);
  }

  // new ones come under a filter too
  await choose(page, 'Comments');
  await comment(boris, post.id, 'And the sky');
  await expect(rows(page)).toHaveCount(2, soon);
  await expect(rows(page).first()).toContainText('And the sky');
});

test('[034-AC3] a filter that failed says so, and the others work', async ({ page, browser, account }) => {
  const boris = await newPerson(browser);
  await put(boris.request, `profiles/${account!.username}/follow`);
  await page.route('**/api/notifications?filter=comments', (route) => route.fulfill(fails));
  await page.goto('/notifications');
  await choose(page, 'Comments');
  await expect(main(page).getByText("Couldn't load. Check your connection and try again.")).toBeVisible();
  await choose(page, 'Follows');
  await expect(rows(page)).toHaveCount(1);
  await page.unroute('**/api/notifications?filter=comments');
  await choose(page, 'Comments');
  await expect(main(page).getByText('Nothing here yet')).toBeVisible();
});

test('[034-AC5] «Follow back»: an open account at once, a private one is asked, an error is said', async ({ page, account, browser }) => {
  const [open, closed] = [await another(browser), await another(browser)];
  await makePrivate(closed.page);
  for (const one of [open, closed]) await follow(one.page, account!.username);
  await page.goto('/notifications');
  const button = (name: string, label: string) => rows(page).filter({ hasText: name }).getByRole('button', { name: label, exact: true });

  await page.route('**/follow', (route) => route.fulfill(fails));
  await button(open.username, 'Follow back').click();
  await expect(rows(page).filter({ hasText: open.username }).getByRole('alert')).toBeVisible();
  await page.unroute('**/follow');

  await button(open.username, 'Follow back').click();
  await expect(button(open.username, 'Unfollow')).toBeVisible();
  await button(closed.username, 'Follow back').click();
  await expect(button(closed.username, 'Requested')).toBeVisible();
  // the other button works too
  await button(open.username, 'Unfollow').click();
  await expect(button(open.username, 'Follow back')).toBeVisible();
  await button(open.username, 'Follow back').click();
  await expect(button(open.username, 'Unfollow')).toBeVisible();

  await page.reload();
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).getByRole('button', { name: 'Follow back' })).toHaveCount(0);
});

test('[034-AC6] a mention in a Story is a new notification that opens the chat with it', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await page.goto('/search');
  await publishStory(boris.request, { mentions: [{ username: account!.username, x: 50, y: 50 }] });
  await expect(bell(page)).toHaveAccessibleName(withNumber(1), soon);
  await page.goto('/notifications');
  await choose(page, 'Tags and mentions');
  await expect(rows(page)).toContainText(`${boris.username} mentioned you in a story`);
  await rows(page).getByRole('link', { name: 'mentioned you in a story' }).click();
  await expect(page).toHaveURL(`/messages/${boris.username}`);
  await expect(main(page).getByRole('log').getByRole('listitem')).toHaveCount(1);
});

test('[034-AC7] requests to follow stand only under «All» and «Follows», and what is new stays marked under a filter', async ({ page, account, browser }) => {
  await makePrivate(page);
  const boris = await another(browser);
  await follow(boris.page, account!.username);
  const post = await publish(page.request);
  const vera = await newPerson(browser);
  await put(vera.request, `profiles/${account!.username}/follow`);
  await put(page.request, `follow-requests/${vera.username}`);
  await comment(vera, post.id, 'What a sea');

  await page.goto('/notifications');
  const asking = main(page).getByRole('heading', { name: 'Follow requests 1' });
  for (const [name, isThere] of [['All', 1], ['Comments', 0], ['Follows', 1], ['Tags and mentions', 0]] as const) {
    await choose(page, name);
    await expect(filters(page).getByRole('button', { pressed: true })).toHaveText(name);
    await expect(asking).toHaveCount(isThere);
  }
  await choose(page, 'Comments');
  await expect(rows(page)).toContainText('New.');
  await expect(bell(page)).toHaveAccessibleName('Notifications', soon);
});

test('[034-AC7] notifications arriving while a filter is open are marked seen', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const post = await publish(page.request);
  const unread = async () => (await (await page.request.get(`${webUrl}/api/chats/news`)).json()).notifications;
  await page.goto('/notifications');
  await choose(page, 'Comments');
  await expect(main(page).getByText('Nothing here yet')).toBeVisible();

  await comment(boris, post.id, 'A comment under the open filter');
  await expect(rows(page)).toContainText('A comment under the open filter', soon);
  await expect.poll(unread, { timeout: 8000 }).toBe(0);

  // An event outside the selected filter is seen too (034-AC7).
  await put(boris.request, `profiles/${account!.username}/follow`);
  await expect.poll(unread, { timeout: 8000 }).toBe(0);
  await expect(rows(page)).toHaveCount(1);
});

for (const [locale, theme] of [['en', 'light'], ['en', 'dark'], ['ru', 'light'], ['ru', 'dark']] as const) {
  test(`[034-AC14] the filters and the rows fit every width and can be read (${locale}, ${theme})`, async ({ page, account, browser }) => {
    const boris = await newPerson(browser);
    const post = await publish(page.request);
    await comment(boris, post.id, 'What a sea, and what a long comment that does not fit into one line of a phone');
    await put(boris.request, `profiles/${account!.username}/follow`);
    await prefer(page.request, { locale, theme });
    await page.goto('/notifications');
    await expect(rows(page)).toHaveCount(2);
    for (const width of [360, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), String(width)).toBe(width);
      expect(await lowContrast(page), String(width)).toEqual([]);
      // a phone gives a finger enough place
      if (width < 768) for (const button of await main(page).getByRole('button').all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(40);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/bell-${locale}-${width}.png` });
    }
    // the words of a button stay in one line
    for (const button of await rows(page).getByRole('button').all()) expect(await button.evaluate((one) => one.scrollHeight <= one.clientHeight)).toBe(true);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/search');
    await page.getByRole('navigation').getByRole('link', { name: /^(Notifications|Уведомления)/ }).click();
    await expect(panel(page).getByRole('listitem')).toHaveCount(2);
    expect(await panel(page).evaluate((one) => [...one.querySelectorAll('li *')].every((child) => child.getBoundingClientRect().right <= one.getBoundingClientRect().right))).toBe(true);
    // the menu has closed again
    await page.mouse.move(900, 600);
    if (process.env.SHOTS) await page.waitForTimeout(400);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/bell-panel-${locale}.png` });
  });
}

test('[034-AC14] the filters by keyboard: the last one comes into the view', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/notifications');
  const last = filters(page).getByRole('button', { name: 'Tags and mentions' });
  await expect(last).not.toBeInViewport();
  await tabTo(page, last);
  await expect(last).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Enter');
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await expect(last).toBeFocused();
});
