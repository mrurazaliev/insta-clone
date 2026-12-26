import { field, messages, newPerson, sendText } from './chats';
import { expect, test, webUrl, type Page } from './fixtures';
import { png, red } from './pictures';

type Person = Awaited<ReturnType<typeof newPerson>>;

const content = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => content(page).getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => content(page).getByRole('heading', { name, exact: true });
const profileLink = (page: Page) => content(page).getByRole('link', { name: 'View profile' });

async function introduce(person: Person, name: string) {
  expect((await person.request.patch(`${webUrl}/api/profiles`, { data: { name, bio: '' } })).ok()).toBe(true);
  const res = await person.request.put(`${webUrl}/api/avatar`, { data: png(300, 300, [[red]]), headers: { 'Content-Type': 'image/png' } });
  expect(res.ok()).toBe(true);
}

test('[025-AC7] the avatar and the name in the list, the header and the small window', async ({ page, account, browser }) => {
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  await introduce(boris, 'Boris Smirnov');
  for (const person of [boris, vera]) await sendText(person.request, account!.username);

  await page.goto('/messages');
  const row = (name: string) => content(page).getByRole('link', { name: new RegExp(name) });
  await expect(row('Boris Smirnov').locator('img')).toBeVisible();
  // without a name the username, without an avatar the sign of a person
  await expect(row(vera.username).locator('img')).toHaveCount(0);

  await row('Boris Smirnov').click();
  const header = content(page).locator('header');
  await expect(header.getByRole('heading', { name: 'Boris Smirnov' })).toBeVisible();
  await expect(header.getByText(boris.username, { exact: true })).toBeVisible();
  await expect(header.locator('img')).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: /^Messages/ }).click();
  const small = page.getByRole('region', { name: 'Messages' });
  await small.getByRole('button', { name: /Boris Smirnov/ }).click();
  await expect(small.locator('header').getByRole('heading', { name: 'Boris Smirnov' })).toBeVisible();
  await expect(small.locator('header img')).toBeVisible();
});

test('[025-AC8] the beginning of a chat: whom it is with, and the way to the profile', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await introduce(boris, 'Boris Smirnov');
  await page.goto(`/messages/${boris.username}`);
  await expect(profileLink(page)).toBeVisible();
  await expect(content(page).getByText('No messages yet. Write the first one.')).toBeVisible();
  await profileLink(page).click();
  await expect(page).toHaveURL(`${webUrl}/${boris.username}`);

  // a long chat: only when its first message is here
  for (let i = 0; i < 70; i++) await sendText(boris.request, account!.username, `message ${i}`);
  await page.goto(`/messages/${boris.username}`);
  await expect(messages(page).last()).toContainText('message 69');
  await expect(profileLink(page)).toHaveCount(0);
  const log = content(page).getByRole('log');
  await expect(async () => {
    await log.evaluate((element) => (element.scrollTop = 0));
    await expect(profileLink(page)).toBeInViewport({ timeout: 500 });
  }).toPass();
  await expect(messages(page)).toHaveCount(70);

  await heading(page, 'Boris Smirnov').click();
  await expect(page).toHaveURL(`${webUrl}/${boris.username}`);
});

test('[025-AC13] one line that grows up to five and then scrolls, on the page and in the small window', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.setViewportSize({ width: 1440, height: 900 });

  const check = async (typed: ReturnType<typeof field>) => {
    await expect(typed).toHaveAttribute('placeholder', 'Message…');
    const heightOf = async (lines: number) => {
      await typed.fill(Array(lines).fill('a').join('\n'));
      return typed.evaluate((element) => element.clientHeight);
    };
    const heights = [await heightOf(1), await heightOf(2), await heightOf(5), await heightOf(9)] as const;
    expect(heights[1]).toBeGreaterThan(heights[0]);
    expect(heights[2] - heights[0]).toBeCloseTo(4 * (heights[1] - heights[0]), 0);
    expect(heights[3]).toBe(heights[2]);
    expect(await typed.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    await typed.fill('');
  };

  await page.goto(`/messages/${boris.username}`);
  await check(field(page));
  await expect(button(page, 'Choose photo')).toBeVisible();
  await expect(button(page, 'Send')).toBeVisible();

  await page.goto('/');
  const small = page.getByRole('region', { name: 'Messages' });
  await page.getByRole('button', { name: /^Messages/ }).click();
  await small.getByRole('button', { name: 'New message' }).click();
  await small.getByRole('textbox').fill(boris.username);
  await small.getByRole('button', { name: boris.username }).click();
  await small.getByRole('button', { name: 'Chat', exact: true }).click();
  await check(small.getByRole('textbox', { name: 'Message…' }));
  await expect(small.getByRole('button', { name: 'Choose photo' })).toBeVisible();
  await expect(small.getByRole('button', { name: 'Send', exact: true })).toBeVisible();
});
