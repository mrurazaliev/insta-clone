import { messages, newPerson, sendText } from './chats';
import { expect, test, webUrl, type Page } from './fixtures';
import { sleepingServer, unanswered, wakingText } from './sleeping-server';

const deleting = /\/api\/messages\/[^/]+$/;
const seconds = 1000;
const question = (page: Page) => page.getByRole('alertdialog', { name: /^Delete message\?/ });
// the question hides the page below from the roles
const below = (page: Page) => page.locator('[role=log] li');
const row = (page: Page, username: string) => page.getByRole('main').locator(`a[href="/messages/${username}"]`);

const ask = (page: Page) => messages(page).last().getByRole('button', { name: 'Delete message' }).click();
const answer = (page: Page, name: string) => question(page).getByRole('button', { name }).click();

test('[009-AC34] [009-AC35] [009-AC37] deleted for both, the lists show the earlier message', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(page.request, boris.username, 'first');
  const { id } = await sendText(page.request, boris.username, 'second');
  const his = await boris.context.newPage();
  await his.setViewportSize({ width: 1280, height: 720 });
  await his.goto(`/messages/${account!.username}`);
  await page.goto(`/messages/${boris.username}`);
  await expect(messages(his)).toHaveCount(2);
  await expect(his.getByRole('button', { name: 'Delete message' })).toHaveCount(0);

  await ask(page);
  await answer(page, 'Cancel');
  await expect(messages(page)).toHaveCount(2);

  // it was deleted in another tab already, and that is no error
  await page.route('**/api/chats/news', (route) => route.abort());
  expect((await page.request.delete(`${webUrl}/api/messages/${id}`)).status()).toBe(204);
  await ask(page);
  await answer(page, 'Delete');
  await expect(question(page)).toHaveCount(0);
  await expect(messages(page)).toHaveCount(1);
  await page.unroute('**/api/chats/news');

  await expect(messages(his)).toHaveCount(1);
  await expect(messages(his)).toContainText('first');
  await expect(row(his, account!.username)).toContainText('first');
  await expect(row(page, boris.username)).toContainText('first');
});

test('[009-AC38] an error and no internet: the message stays', async ({ page, context, browser }) => {
  const boris = await newPerson(browser);
  await sendText(page.request, boris.username);
  await page.goto(`/messages/${boris.username}`);
  await page.route(deleting, (route) => route.fulfill({ status: 500, json: { code: 'internal', message: 'No' } }));

  await ask(page);
  await answer(page, 'Delete');
  await expect(question(page).getByRole('alert')).toHaveText("Couldn't delete. Try again.");
  await expect(below(page)).toHaveCount(1);

  await context.setOffline(true);
  await answer(page, 'Delete');
  await expect(question(page).getByRole('alert')).toHaveText("Connection lost. Try again when you're back online.");
  await context.setOffline(false);
  await page.unroute(deleting);
  await answer(page, 'Delete');
  await expect(messages(page)).toHaveCount(0);
});

for (const wakes of [true, false]) {
  test(`[009-AC19] deleting on a sleeping server: ${wakes ? 'once when it wakes up' : 'an error after 90 seconds, never later'}`, async ({
    page,
    browser,
  }) => {
    const boris = await newPerson(browser);
    await sendText(page.request, boris.username);
    await page.clock.install();
    await page.route('**/api/chats/news', (route) => route.abort());
    const requests = unanswered(page);
    await page.goto(`/messages/${boris.username}`);
    await expect(messages(page)).toHaveCount(1);
    // an answer that comes later would show an awake server
    await expect.poll(() => requests.size).toBe(0);
    const server = await sleepingServer(page);
    await page.clock.fastForward(16 * 60 * seconds);
    await ask(page);
    await answer(page, 'Delete');
    await expect.poll(() => server.count('GET /api/health')).toBe(1);
    const sent = () => server.requests.filter((request) => request.startsWith('DELETE')).length;

    await page.clock.fastForward((wakes ? 5 : 91) * seconds);
    if (wakes) {
      await expect(question(page).getByText(wakingText)).toBeVisible();
      expect(sent()).toBe(0);
      await server.wake();
      await expect(question(page)).toHaveCount(0);
      await expect(messages(page)).toHaveCount(0);
      expect(sent()).toBe(1);
    } else {
      await expect(question(page).getByRole('alert')).toBeVisible();
      await server.wake();
      await page.clock.fastForward(10 * seconds);
      expect(sent()).toBe(0);
      await expect(below(page)).toHaveCount(1);
    }
  });
}
