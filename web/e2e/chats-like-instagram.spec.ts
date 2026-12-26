import { field, messages, newPerson, send, sendText } from './chats';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { tabTo } from './keyboard';
import { put } from './notifications';
import { fails, makePrivate } from './private';

const soon = { timeout: 5000 };
const main = (page: Page) => page.getByRole('main');
const requests = (page: Page) => main(page).getByRole('button', { name: /^Requests/ });
const dialog = (page: Page) => page.getByRole('dialog', { name: /^(New message|Новое сообщение)$/ });
const people = (page: Page) => dialog(page).getByRole('listitem');

test('[034-AC8] [034-AC9] «Requests» is always beside «Messages» and opens a screen of its own', async ({ page, account, browser }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await makePrivate(page);
  await page.goto('/messages');
  await expect(requests(page)).toHaveText('Requests');
  await requests(page).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Message requests');
  await expect(main(page).getByText('No requests')).toBeVisible();
  await expect(main(page).getByText("These messages are from people who don't follow you.")).toBeVisible();
  await expect(main(page).getByRole('searchbox')).toHaveCount(0);
  await expect(main(page).getByText(account!.username)).toHaveCount(0);

  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  await main(page).getByRole('listitem').getByRole('link').click({ timeout: 8000 });
  // the chat takes the place of the explanation, the requests stay at the left
  await expect(main(page).getByRole('button', { name: 'Accept' })).toBeVisible();
  await expect(main(page).getByText("These messages are from people who don't follow you.")).toHaveCount(0);
  await expect(main(page).getByRole('heading', { name: 'Message requests' })).toBeVisible();
  await main(page).getByRole('button', { name: 'Back' }).click();
  await expect(requests(page)).toHaveText('Requests (1)');
  await expect(main(page).getByRole('searchbox')).toBeVisible();

  await page.goto('/search');
  await page.getByRole('button', { name: /^Messages/ }).click();
  await expect(page.getByRole('region', { name: 'Messages' }).getByRole('button', { name: 'Requests (1)' })).toBeVisible();
});

test('[034-AC10] no chats yet: the text at the left, on a phone the button is under it', async ({ page }) => {
  await page.goto('/messages');
  const button = main(page).getByRole('button', { name: 'Send message' });
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(main(page).getByText('Chats will appear here when you send or receive a message')).toBeVisible();
    await expect(button).toHaveCount(1);
  }
  await button.click();
  await expect(dialog(page)).toBeVisible();
});

test('[034-AC11] [034-AC12] «New message» begins with those I follow, and the empty chat with the cursor in the field', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  expect((await boris.request.patch(`${webUrl}/api/profiles`, { data: { name: 'Boris Smirnov', bio: '' } })).ok()).toBe(true);
  await put(page.request, `profiles/${boris.username}/follow`);
  await page.goto('/messages');
  await main(page).getByRole('button', { name: 'New message' }).click();

  const to = dialog(page).getByRole('textbox', { name: 'To:' });
  await expect(to).toBeFocused();
  await expect(to).toHaveAttribute('placeholder', 'Search…');
  await expect(people(page)).toHaveCount(1);
  // the name above the username
  expect((await people(page).innerText()).split('\n').filter(Boolean)).toEqual(['Boris Smirnov', boris.username]);
  await to.fill(vera.username);
  await expect(people(page)).toContainText([vera.username]);
  await to.fill('');
  await expect(people(page)).toContainText(['Boris Smirnov']);
  await people(page).getByRole('button').click();
  await dialog(page).getByRole('button', { name: 'Chat', exact: true }).click();

  await expect(page).toHaveURL(`/messages/${boris.username}`);
  await expect(main(page).getByText(`${boris.username} · Insta Clone`)).toBeVisible();
  await expect(field(page)).toBeFocused();
});

test('[034-AC11] the list of those I follow failed: it says so, and the search works', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.route('**/following*', (route) => route.fulfill(fails));
  await page.goto('/messages');
  await main(page).getByRole('button', { name: 'New message' }).click();
  await expect(dialog(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await dialog(page).getByRole('textbox', { name: 'To:' }).fill(boris.username);
  await expect(people(page)).toContainText([boris.username]);
});

test('[034-AC13] an emoji goes to the place of the cursor, by mouse and by keyboard', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.goto(`/messages/${boris.username}`);
  await field(page).fill('Hello world');
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
  await main(page).getByRole('button', { name: 'Add emoji' }).click();
  await page.getByRole('button', { name: '🔥', exact: true }).click();
  await expect(field(page)).toHaveValue('Hello🔥 world');
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('!');
  await expect(field(page)).toHaveValue('Hello🔥! world');

  await tabTo(page, main(page).getByRole('button', { name: 'Add emoji' }));
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '😀', exact: true }).press('Enter');
  await expect(field(page)).toHaveValue('Hello🔥!😀 world');
  await send(page).click();
  await expect(messages(page)).toContainText(['Hello🔥!😀 world']);
});

for (const [locale, theme] of [['en', 'light'], ['en', 'dark'], ['ru', 'light'], ['ru', 'dark']] as const) {
  test(`[034-AC14] the chats fit every width and can be read (${locale}, ${theme})`, async ({ page, browser }) => {
    const boris = await newPerson(browser);
    expect((await boris.request.patch(`${webUrl}/api/profiles`, { data: { name: 'Boris With A Very Long Name That Does Not Fit Anywhere At All', bio: '' } })).ok()).toBe(true);
    await put(page.request, `profiles/${boris.username}/follow`);
    await prefer(page.request, { locale, theme });
    const check = async (screen: string) => {
      for (const width of [360, 375, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `${screen} ${width}`).toBe(width);
        expect(await lowContrast(page), `${screen} ${width}`).toEqual([]);
        // a phone gives a finger enough place
        if (width < 768) for (const button of await page.locator('main button:visible, [role=dialog] button:visible').all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(40);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/like-${screen}-${locale}-${width}.png` });
      }
    };
    await page.goto('/messages');
    const link = main(page).getByRole('button', { name: { en: 'Requests', ru: 'Запросы' }[locale], exact: true });
    await expect(link).toBeVisible(soon);
    await check('empty');
    await link.click();
    await check('requests');
    await page.goto('/messages?new');
    await expect(people(page)).toHaveCount(1);
    await check('new');
    await page.goto(`/messages/${boris.username}`);
    await expect(main(page).getByText(`${boris.username} · Insta Clone`)).toBeVisible();
    await check('chat');
  });
}
