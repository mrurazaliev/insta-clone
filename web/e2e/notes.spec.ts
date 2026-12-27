import { messages, newPerson, textsOf } from './chats';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type APIRequestContext, type Browser, type Page } from './fixtures';
import { addFriend, follow } from './instants';
import { tabTo } from './keyboard';
import { fails } from './private';
import { sleepingServer, unanswered, wakingText } from './sleeping-server';

const main = (page: Page) => page.getByRole('main');
const row = (page: Page) => main(page).getByRole('list', { name: 'Notes' });
const face = (page: Page, text: string) => row(page).getByRole('button').filter({ hasText: text });
const dialog = (page: Page) => page.getByRole('dialog');
const field = (page: Page) => dialog(page).getByRole('textbox', { name: "What's on your mind?" });
const inDialog = (page: Page, name: string) => dialog(page).getByRole('button', { name, exact: true });
const publish = async (request: APIRequestContext, text: string, audience = 'mutual') => {
  const res = await request.put(`${webUrl}/api/notes`, { data: { requestId: crypto.randomUUID(), text, audience } });
  expect(res.status()).toBe(200);
};

// somebody who follows me and whom I follow
async function mutual(page: Page, me: string, browser: Browser) {
  const person = await newPerson(browser);
  await follow(page.request, person.username);
  await follow(person.request, me);
  return person;
}

test('[037-AC5] [037-AC6] [037-AC7] [037-AC9] a note is written in the cloud, seen, replaced and deleted', async ({ page, account, browser }) => {
  const boris = await mutual(page, account!.username, browser);
  await page.goto('/messages');
  await expect(row(page).getByRole('button')).toHaveCount(1);
  await face(page, 'Your note').click();
  await expect(dialog(page)).toHaveAccessibleName('New note');
  await expect(field(page)).toBeFocused();
  await expect(inDialog(page, 'Share')).toBeDisabled();
  await field(page).fill('x'.repeat(61));
  await expect(dialog(page).getByText('Up to 60 characters')).toBeVisible();
  await expect(inDialog(page, 'Share')).toBeDisabled();
  await field(page).fill('At the sea');
  await inDialog(page, 'Add emoji').click();
  await page.getByRole('button', { name: '🔥', exact: true }).click();
  await expect(field(page)).toHaveValue('At the sea🔥');
  await inDialog(page, 'Share').click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(face(page, 'At the sea🔥')).toBeVisible();

  const his = await boris.context.newPage();
  await his.goto('/messages');
  await expect(row(his).getByRole('button')).toHaveText([/Your note/, /At the sea🔥/]);

  await face(page, 'At the sea🔥').click();
  await expect(dialog(page).getByText('just now · Mutual follows')).toBeVisible();
  await inDialog(page, 'New note').click();
  await field(page).fill('Only for the close ones');
  await dialog(page).getByRole('radio', { name: 'Close friends' }).check();
  await field(page).press('Enter');
  await expect(face(page, 'Only for the close ones')).toBeVisible();
  await his.reload();
  await expect(row(his).getByRole('button')).toHaveText([/Your note/]);
  await addFriend(page.request, boris.username);
  await his.reload();
  await expect(face(his, 'Only for the close ones')).toBeVisible();

  await face(page, 'Only for the close ones').click();
  await inDialog(page, 'Delete note').click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page).getByRole('button')).toHaveText([/Note….*Your note/]);
});

test('[037-AC10] the answer comes into the chat with the words of the note', async ({ page, account, browser }) => {
  const boris = await mutual(page, account!.username, browser);
  await publish(boris.request, 'At the sea');
  await page.goto('/messages');
  await face(page, 'At the sea').click();
  const answer = dialog(page).getByRole('textbox', { name: `Reply to ${boris.username}…` });
  await answer.fill('Take me with you');
  await answer.press('Enter');
  await expect(dialog(page).getByRole('status')).toHaveText('Sent');
  // the same words again are another answer
  await answer.fill('Take me with you');
  await answer.press('Enter');
  await expect.poll(() => textsOf(boris.request, account!.username)).toEqual(['Take me with you', 'Take me with you']);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await boris.request.delete(`${webUrl}/api/notes`);
  await page.goto(`/messages/${boris.username}`);
  await expect(messages(page)).toContainText(['Reply to a note']);
  await expect(messages(page)).toContainText(['At the sea']);

  // «Back» closes the window and not the page
  await publish(boris.request, 'At home');
  await page.goto('/messages');
  await face(page, 'At home').click();
  await expect(dialog(page)).toBeVisible();
  await page.goBack();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page).toHaveURL('/messages');
});

test('[037-AC11] the cloud over the photo of a profile', async ({ page, account, browser }) => {
  const boris = await mutual(page, account!.username, browser);
  await publish(boris.request, 'At the sea');
  await page.goto(`/${boris.username}`);
  await main(page).getByRole('button', { name: 'At the sea' }).click();
  await expect(dialog(page).getByRole('textbox', { name: /^Reply to/ })).toBeVisible();

  const vera = await newPerson(browser);
  await publish(vera.request, 'Not for you');
  await page.goto(`/${vera.username}`);
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText(vera.username);
  await expect(main(page).getByText('Not for you')).toHaveCount(0);

  await page.goto('/profile');
  await main(page).getByRole('button', { name: 'Note…' }).click();
  await field(page).fill('At home');
  await inDialog(page, 'Share').click();
  await expect(main(page).getByRole('button', { name: 'At home' })).toBeVisible();
});

test('[037-AC15] what goes wrong is said, the words stay', async ({ page, account, browser }) => {
  const boris = await mutual(page, account!.username, browser);
  await publish(boris.request, 'At the sea');
  await page.goto('/messages');
  await face(page, 'At the sea').click();
  await boris.request.delete(`${webUrl}/api/notes`);
  const answer = dialog(page).getByRole('textbox', { name: /^Reply to/ });
  await answer.fill('Hello');
  await answer.press('Enter');
  await expect(dialog(page).getByRole('alert')).toHaveText('This note is no longer available');
  await expect(answer).toHaveValue('Hello');
  await page.keyboard.press('Escape');

  await face(page, 'Your note').click();
  await field(page).fill('At home');
  await page.route('**/api/notes', (route) => route.fulfill(fails));
  await inDialog(page, 'Share').click();
  await expect(dialog(page).getByRole('alert')).toHaveText("Couldn't save. Try again.");
  await page.unroute('**/api/notes');
  await page.context().setOffline(true);
  await inDialog(page, 'Share').click();
  await expect(dialog(page).getByRole('alert')).toHaveText("Connection lost. Try again when you're back online.");
  await page.context().setOffline(false);
  await expect(field(page)).toHaveValue('At home');
  await inDialog(page, 'Share').click();
  await expect(face(page, 'At home')).toBeVisible();

  // the row failed: the chats are there, nothing says that I have no note, and a press asks again
  await page.route('**/api/notes', (route) => route.fulfill(fails));
  await page.goto('/messages');
  await expect(main(page).getByText('Chats will appear here when you send or receive a message')).toBeVisible();
  await expect(face(page, 'Your note')).toBeVisible();
  await expect(row(page).getByText('Note…')).toHaveCount(0);
  await page.unroute('**/api/notes');
  await face(page, 'Your note').click();
  await expect(face(page, 'At home')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
});

for (const place of ['the row', 'the profile']) {
  test(`[037-AC15] a note opened from ${place} goes away while it is answered: the window and the words stay`, async ({ page, account, browser }) => {
    const boris = await mutual(page, account!.username, browser);
    await publish(boris.request, 'At the sea');
    await page.goto(place === 'the row' ? '/messages' : `/${boris.username}`);
    const opener = main(page).getByRole('button', { name: /At the sea/ });
    await opener.click();
    const answer = dialog(page).getByRole('textbox', { name: /^Reply to/ });
    await answer.fill('Hello');
    await boris.request.delete(`${webUrl}/api/notes`);
    // the internet comes back, and everything is read again
    const again = page.waitForResponse('**/api/notes**');
    await page.context().setOffline(true);
    await page.context().setOffline(false);
    await again;
    await expect(main(page).getByText('At the sea')).toHaveCount(0);
    await expect(answer).toHaveValue('Hello');
    await answer.press('Enter');
    await expect(dialog(page).getByRole('alert')).toHaveText('This note is no longer available');
    await page.goBack();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(place === 'the row' ? '/messages' : `/${boris.username}`);
  });
}

test('[037-AC15] a sleeping server: the wait is said, then the note is published once', async ({ page }) => {
  const requests = unanswered(page);
  await page.goto('/messages');
  await face(page, 'Your note').click();
  await field(page).fill('At home');
  await page.clock.install();
  await expect.poll(() => requests.size).toBe(0);
  const server = await sleepingServer(page);
  await page.clock.fastForward(16 * 60_000);
  await inDialog(page, 'Share').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await page.clock.fastForward(6000);
  await expect(dialog(page).getByText(wakingText)).toBeVisible();
  await server.wake();
  await expect(face(page, 'At home')).toBeVisible();
  expect(server.count('PUT /api/notes')).toBe(1);
});

test('[037-AC16] everything by keyboard', async ({ page, account, browser }) => {
  const boris = await mutual(page, account!.username, browser);
  await publish(boris.request, 'At the sea');
  await page.goto('/messages');
  await expect(row(page).getByRole('button')).toHaveCount(2);
  await tabTo(page, face(page, 'Your note'));
  await page.keyboard.press('Enter');
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('At home');
  await tabTo(page, dialog(page).getByRole('radio', { name: 'Mutual follows' }));
  await page.keyboard.press('ArrowDown');
  await expect(dialog(page).getByRole('radio', { name: 'Close friends' })).toBeChecked();
  await tabTo(page, inDialog(page, 'Share'));
  await page.keyboard.press('Enter');
  await expect(face(page, 'At home')).toBeFocused();
  await tabTo(page, face(page, 'At the sea'));
  await page.keyboard.press('Enter');
  await tabTo(page, dialog(page).getByRole('textbox', { name: /^Reply to/ }));
  await page.keyboard.press('Escape');
  await expect(face(page, 'At the sea')).toBeFocused();
});

for (const [locale, theme] of [['en', 'dark'], ['ru', 'light']] as const) {
  test(`[037-AC16] fits every width and can be read (${locale}, ${theme})`, async ({ page, account, browser }) => {
    test.setTimeout(60_000);
    for (const text of ['A long note that does not fit into two lines of the cloud 🔥', 'Short', 'Third', 'Fourth', 'Fifth']) {
      await publish((await mutual(page, account!.username, browser)).request, text);
    }
    await publish(page.request, 'Моя заметка с длинным текстом, который не помещается');
    await prefer(page.request, { locale, theme });
    const check = async (screen: string) => {
      for (const width of [360, 375, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `${screen} ${width}`).toBe(width);
        expect(await lowContrast(page), `${screen} ${width}`).toEqual([]);
        if (width < 768) for (const button of await page.locator('[role=dialog] button:visible').all()) expect((await button.boundingBox())!.height, screen).toBeGreaterThanOrEqual(44);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/note-${screen}-${locale}-${width}.png` });
      }
    };
    await page.goto('/messages');
    const buttons = main(page).getByRole('list', { name: /^(Notes|Заметки)$/ }).getByRole('button');
    await expect(buttons).toHaveCount(6);
    await check('row');
    await buttons.nth(5).click();
    await expect(dialog(page)).toBeVisible();
    await check('theirs');
    await page.keyboard.press('Escape');
    await buttons.first().click();
    await check('mine');
    await dialog(page).getByRole('button', { name: /^(New note|Новая заметка)$/ }).click();
    await check('new');
    await page.keyboard.press('Escape');
    await page.goto('/profile');
    await expect(main(page).getByRole('button', { name: /^Моя заметка/ })).toBeVisible();
    await check('profile');
    await page.setViewportSize({ width: 375, height: 800 });
    expect((await main(page).getByRole('button', { name: /^Моя заметка/ }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
}
