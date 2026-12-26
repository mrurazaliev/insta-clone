import { field, messages, newPerson, sendText } from './chats';
import { expect, test, webUrl, type Page } from './fixtures';

type Person = Awaited<ReturnType<typeof newPerson>>;

const content = (page: Page) => page.getByRole('main');
const row = (page: Page, { username }: Person) => content(page).locator(`a[href="/messages/${username}"]`);
const list = (page: Page) => content(page).getByRole('heading', { name: 'Messages', exact: true });
const search = (page: Page) => content(page).getByRole('searchbox', { name: 'Search' });
const loadError = "Couldn't load. Check your connection and try again.";

const wide = { width: 1024, height: 700 };

async function twoChats(browser: Parameters<typeof newPerson>[0], me: string) {
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  await sendText(boris.request, me, 'from Boris');
  await sendText(vera.request, me, 'from Vera');
  return [boris, vera] as const;
}

test('[025-AC1] [025-AC2] the list at the left, the chat at the right, the menu of icons', async ({ page, account, browser }) => {
  const people: Person[] = [];
  for (let i = 0; i < 15; i++) people.push(await newPerson(browser));
  for (const person of people) await sendText(person.request, account!.username);
  for (let i = 0; i < 25; i++) await sendText(people[0]!.request, account!.username, `message ${i}`);
  const oldest = people[1]!;

  for (const width of [1024, 1920]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(`/messages/${people[0]!.username}`);
    await expect(messages(page).last()).toContainText('message 24');
    const [left, right] = [(await list(page).boundingBox())!, (await field(page).boundingBox())!];
    expect(left.x).toBeLessThan(right.x);
    // the menu
    const home = (await page.getByRole('navigation').getByRole('link', { name: 'Home' }).boundingBox())!;
    expect(home.width).toBeLessThan(72);

    await row(page, oldest).scrollIntoViewIfNeeded();
    const place = (await row(page, oldest).boundingBox())!.y;
    await expect(messages(page).last()).toBeInViewport();
    await row(page, oldest).click();
    await expect(page).toHaveURL(`${webUrl}/messages/${oldest.username}`);
    await expect(messages(page)).toHaveCount(1);
    await expect(row(page, oldest)).toHaveAttribute('aria-current', 'page');
    expect((await row(page, oldest).boundingBox())!.y).toBe(place);
    expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollHeight])).toEqual([0, 700]);
  }

  await page.goto('/');
  // the same everywhere since 032
  expect((await page.getByRole('navigation').getByRole('link', { name: 'Home' }).boundingBox())!.width).toBeLessThan(72);
});

test('[025-AC3] no chat is open: what the section is for, and the way to «New message»', async ({ page }) => {
  await page.setViewportSize(wide);
  await page.goto('/messages');

  await expect(content(page).getByRole('heading', { name: 'Your messages' })).toBeVisible();
  await expect(content(page).getByText('Send photos and messages to a friend')).toBeVisible();
  await expect(content(page).getByText('Chats will appear here when you send or receive a message')).toBeVisible();
  await content(page).getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('dialog', { name: 'New message' })).toBeVisible();
});

test('[025-AC4] on a narrow screen the list or the chat, with an arrow back', async ({ page, account, browser }) => {
  const [boris] = await twoChats(browser, account!.username);
  for (const width of [1023, 360]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/messages');
    await expect(list(page)).toBeVisible();
    await expect(content(page).getByText('Your messages')).toBeHidden();

    await row(page, boris).click();
    await expect(field(page)).toBeVisible();
    await expect(list(page)).toBeHidden();

    await content(page).getByRole('link', { name: 'Messages', exact: true }).click();
    await expect(list(page)).toBeVisible();
    await expect(field(page)).toHaveCount(0);
  }
});

test('[025-AC5] another chat asks about an unsent text', async ({ page, account, browser }) => {
  const [boris, vera] = await twoChats(browser, account!.username);
  await page.setViewportSize(wide);
  await page.goto(`/messages/${boris.username}`);
  const question = page.getByRole('alertdialog').or(page.getByRole('dialog', { name: 'Discard changes?' }));

  await field(page).fill('unsent');
  await row(page, vera).click();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(field(page)).toHaveValue('unsent');
  await expect(page).toHaveURL(`${webUrl}/messages/${boris.username}`);

  // not by a link: through «New message»
  await content(page).getByRole('button', { name: 'New message' }).click();
  const window = page.getByRole('dialog', { name: 'New message' });
  await window.getByRole('textbox').fill(vera.username);
  await window.getByRole('button', { name: vera.username }).click();
  await window.getByRole('button', { name: 'Chat', exact: true }).click();
  await question.getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL(`${webUrl}/messages/${vera.username}`);
  await expect(messages(page)).toContainText('from Vera');
  await expect(field(page)).toHaveValue('');
});

test('[025-AC6] one column fails, the other works', async ({ page, account, browser }) => {
  const [boris] = await twoChats(browser, account!.username);
  await page.setViewportSize(wide);
  // Exercise the explicit retry without the news poll recovering the list first.
  await page.route(/\/api\/chats\/news$/, (route) => route.abort());
  const fails = (address: RegExp) =>
    page.route(address, (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } }));

  for (const address of [/\/api\/chats$/, /\/api\/chats\/with\/[^/]+$/]) {
    await fails(address);
    await page.goto(`/messages/${boris.username}`);
    await expect(content(page).getByText(loadError)).toHaveCount(1);
    await expect(address.test(`${webUrl}/api/chats`) ? field(page) : row(page, boris)).toBeVisible();
    await page.unroute(address);
    await content(page).getByRole('button', { name: 'Try again' }).click();
    await expect(field(page)).toBeVisible();
    await expect(row(page, boris)).toBeVisible();
  }
});

test('[025-AC9] the search over the list finds a person and opens the chat', async ({ page, account, browser }) => {
  const [boris] = await twoChats(browser, account!.username);
  const stranger = await newPerson(browser);
  await page.setViewportSize(wide);
  await page.goto('/messages');
  await expect(row(page, boris)).toBeVisible();

  await search(page).fill(`@${stranger.username}`);
  await expect(row(page, stranger)).toBeVisible();
  await expect(row(page, boris)).toHaveCount(0);
  await search(page).fill('');
  await expect(row(page, boris)).toBeVisible();

  await search(page).fill(stranger.username);
  await row(page, stranger).click();
  await expect(page).toHaveURL(`${webUrl}/messages/${stranger.username}`);
  await expect(field(page)).toBeVisible();
  await expect(search(page)).toHaveValue('');
  await expect(row(page, boris)).toBeVisible();
});
