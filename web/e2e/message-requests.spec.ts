import { field, messages, newPerson, send, sendText, textsOf } from './chats';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type Browser, type Locator, type Page } from './fixtures';
import { tabTo } from './keyboard';
import { fails, makePrivate } from './private';

const soon = { timeout: 5000 };
const main = (page: Page) => page.getByRole('main');
const button = (place: Page | Locator, name: string) => place.getByRole('button', { name, exact: true });
const line = (place: Page | Locator, count = 1) => button(place, `Requests (${count})`);
const row = (place: Page | Locator, name: string) => place.getByRole('listitem').filter({ hasText: name });
const seenTo = async (person: Awaited<ReturnType<typeof newPerson>>, name: string) =>
  ((await (await person.request.get(`${webUrl}/api/chats/with/${name}`)).json()) as { seenTo: number }).seenTo;

// somebody who does not follow has written to the private account of this page
async function requested(page: Page, me: string, browser: Browser) {
  await makePrivate(page);
  const stranger = await newPerson(browser);
  await sendText(stranger.request, me, 'May I ask?');
  return stranger;
}

test('[031-AC5] [031-AC6] [031-AC7] a request waits apart, shows no trace of the owner, and becomes a chat', async ({ page, account, browser }) => {
  await makePrivate(page);
  await page.goto('/messages');
  await expect(main(page).getByRole('heading', { level: 1 })).toBeVisible();
  const stranger = await newPerson(browser);
  await sendText(stranger.request, account!.username, 'May I ask?');

  await expect(line(main(page))).toBeVisible(soon);
  await expect(row(main(page), stranger.username)).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Messages/ })).toHaveAccessibleName('Messages');
  await line(main(page)).click();
  await expect(main(page).getByRole('heading', { name: 'Message requests', level: 1 })).toBeVisible();
  await row(main(page), stranger.username).getByRole('link').click();

  await expect(messages(page)).toContainText(['May I ask?']);
  await expect(main(page).getByText(`${stranger.username} wants to send you a message.`)).toBeVisible();
  await expect(field(page)).toHaveCount(0);
  for (const name of ['React', 'Call', 'Video call']) await expect(button(main(page), name)).toHaveCount(0);
  await page.waitForTimeout(1000);
  expect(await seenTo(stranger, account!.username)).toBe(0);

  await button(main(page), 'Accept').click();
  await expect(field(page)).toBeFocused();
  await field(page).fill('Of course');
  await send(page).click();
  await expect.poll(() => textsOf(stranger.request, account!.username)).toEqual(['May I ask?', 'Of course']);
  await expect.poll(() => seenTo(stranger, account!.username)).toBeGreaterThan(0);
  await sendText(stranger.request, account!.username, 'Thank you');
  await expect(messages(page)).toHaveCount(3);

  await expect(main(page).getByText('No requests')).toBeVisible();
  await button(main(page), 'Back').click();
  await expect(row(main(page), stranger.username).first()).toBeVisible();
  await expect(line(main(page))).toHaveCount(0);
});

test('[031-AC1] [031-AC8] [031-AC9] a declined stranger is not told; the owner can still write first', async ({ page, account, browser }) => {
  const stranger = await requested(page, account!.username, browser);
  const his = await stranger.context.newPage();
  await his.goto(`/messages/${account!.username}`);
  const refused = async () => {
    await field(his).fill('And one more');
    await send(his).click();
    await expect(main(his).getByRole('alert')).toHaveText('You have already written to this person. Wait for a reply.');
    await expect(field(his)).toHaveValue('And one more');
  };
  await refused();

  await page.goto(`/messages/${stranger.username}`);
  await button(main(page), 'Decline').click();
  await expect(page).toHaveURL('/messages');
  await expect(line(main(page))).toHaveCount(0);
  await his.reload();
  await refused();
  await expect(messages(his)).toHaveCount(1);

  await page.goto(`/messages/${stranger.username}`);
  await expect(messages(page)).toHaveCount(1);
  await expect(button(main(page), 'React')).toHaveCount(0);
  await field(page).fill('Now I have time');
  await send(page).click();
  await expect(messages(his)).toHaveCount(2, soon);
  await send(his).click();
  await expect(messages(page)).toHaveCount(3, soon);
});

test('[031-AC13] a line among the notifications opens the request', async ({ page, account, browser }) => {
  const stranger = await requested(page, account!.username, browser);
  await page.goto('/notifications');
  await main(page).getByRole('link', { name: 'wants to send you a message' }).click();
  await expect(page).toHaveURL(`/messages/${stranger.username}`);
  await button(main(page), 'Accept').click();
  await expect(field(page)).toBeVisible();
  await page.goto('/notifications');
  await expect(main(page).getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await expect(main(page).getByText('wants to send you a message')).toHaveCount(0);
});

test('[031-AC11] an error and no internet keep the request, another tab decides for this one too', async ({ page, account, browser }) => {
  const stranger = await requested(page, account!.username, browser);
  await page.goto(`/messages/${stranger.username}`);
  const alert = main(page).getByRole('alert');

  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/accept', async (route) => {
    await held;
    await route.fulfill(fails);
  });
  await button(main(page), 'Accept').click();
  for (const name of ['Accept', 'Decline']) await expect(button(main(page), name)).toBeDisabled();
  answer();
  await expect(alert).toBeVisible();
  await page.unroute('**/accept');

  await page.context().setOffline(true);
  await button(main(page), 'Decline').click();
  await expect(alert).toHaveText("Connection lost. Try again when you're back online.");
  await page.context().setOffline(false);
  await expect(button(main(page), 'Accept')).toBeEnabled();

  // accepted elsewhere while this tab is declining
  await page.route('**/decline', async (route) => {
    expect((await page.request.post(`${webUrl}/api/chats/with/${stranger.username}/accept`)).status()).toBe(204);
    await route.continue();
  });
  await button(main(page), 'Decline').click();
  await expect(field(page)).toBeVisible();
});

test('[031-AC12] the same in the small window', async ({ page, account, browser }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const stranger = await requested(page, account!.username, browser);
  await page.goto('/search');
  await page.getByRole('button', { name: /^Messages/ }).click();
  const small = page.getByRole('region', { name: 'Messages' });
  await line(small).click();
  await expect(small.getByRole('heading', { name: 'Message requests' })).toBeVisible();
  await row(small, stranger.username).getByRole('button').click();
  await expect(button(small, 'Accept')).toBeVisible();
  await expect(button(small, 'Call')).toHaveCount(0);
  await button(small, 'Decline').click();
  await expect(small.getByRole('heading', { name: 'Messages' })).toBeVisible();
  await expect(line(small)).toHaveCount(0);
});

test('[031-AC12] everything by keyboard', async ({ page, account, browser }) => {
  const stranger = await requested(page, account!.username, browser);
  await page.goto('/messages');
  await expect(line(main(page))).toBeVisible(soon);
  await tabTo(page, line(main(page)));
  await page.keyboard.press('Enter');
  await expect(button(main(page), 'Back')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(line(main(page))).toBeFocused();
  await page.keyboard.press('Enter');
  await tabTo(page, row(main(page), stranger.username).getByRole('link'));
  await page.keyboard.press('Enter');
  await expect(button(main(page), 'Accept')).toBeVisible();
  await tabTo(page, button(main(page), 'Accept'));
  await page.keyboard.press('Enter');
  await expect(field(page)).toBeFocused();
});

for (const [locale, theme] of [['en', 'dark'], ['ru', 'light']] as const) {
  test(`[031-AC12] fits every width and can be read (${locale}, ${theme})`, async ({ page, account, browser }) => {
    const stranger = await requested(page, account!.username, browser);
    await prefer(page.request, { locale, theme });
    const check = async (screen: string) => {
      for (const width of [360, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `${screen} ${width}`).toBe(width);
        expect(await lowContrast(page), `${screen} ${width}`).toEqual([]);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/request-${screen}-${locale}-${width}.png` });
      }
    };
    const requests = button(main(page), { en: 'Requests (1)', ru: 'Запросы (1)' }[locale]);
    await page.goto('/messages');
    await expect(requests).toBeVisible(soon);
    await check('line');
    await requests.click();
    await expect(row(main(page), stranger.username)).toBeVisible();
    await check('list');
    await page.goto(`/messages/${stranger.username}`);
    await expect(button(main(page), { en: 'Accept', ru: 'Принять' }[locale])).toBeVisible();
    await check('open');
    await page.goto('/notifications');
    await expect(main(page).getByRole('link', { name: { en: 'wants to send', ru: 'хочет написать' }[locale] })).toBeVisible();
    await check('bell');
  });
}
