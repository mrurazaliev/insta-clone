import { field, messages, newPerson, send, textsOf } from './chats';
import { expect, test, type Page } from './fixtures';
import { sleepingServer, wakingText } from './sleeping-server';

const loadError = "Couldn't load. Check your connection and try again.";
const seconds = 1000;

const content = (page: Page) => page.getByRole('main');
const waking = (page: Page) => content(page).getByText(wakingText, { exact: true }).filter({ visible: true });

test.beforeEach(({ page }) => page.clock.install());

test('[009-AC20] «Messages» waits for a sleeping server', async ({ page }) => {
  const server = await sleepingServer(page);
  await page.goto('/messages');
  await expect.poll(() => server.count('GET /api/chats')).toBe(1);
  await expect(content(page).getByRole('status', { name: 'Loading' }).filter({ visible: true })).toBeVisible();

  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();

  await server.wake();
  await expect(content(page).getByText('Chats will appear here when you send or receive a message')).toBeVisible();
  await expect(waking(page)).toHaveCount(0);
});

test('[009-AC20] after 90 seconds: an error and «Try again»', async ({ page }) => {
  const server = await sleepingServer(page, 'refusal');
  await page.goto('/messages');
  await expect.poll(() => server.count('GET /api/chats')).toBeGreaterThan(0);

  // the pauses between the attempts pass one by one
  for (let i = 0; i < 50 && !(await content(page).getByText(loadError).isVisible()); i++) await page.clock.runFor(2 * seconds);
  await expect(content(page).getByText(loadError)).toBeVisible();

  await server.wake();
  await content(page).getByRole('button', { name: 'Try again' }).click();
  await expect(content(page).getByText('Chats will appear here when you send or receive a message')).toBeVisible();
});

test('[009-AC20] a chat waits for a sleeping server', async ({ page, browser }) => {
  // without the list beside it, which waits too
  await page.setViewportSize({ width: 1000, height: 720 });
  const boris = await newPerson(browser);
  const server = await sleepingServer(page);
  await page.goto(`/messages/${boris.username}`);
  await expect.poll(() => server.count(`GET /api/chats/with/${boris.username}`)).toBe(1);
  await expect(content(page).getByRole('status', { name: 'Loading' }).filter({ visible: true })).toBeVisible();

  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();

  await server.wake();
  await expect(content(page).getByText('No messages yet. Write the first one.')).toBeVisible();
});

for (const wakes of [true, false]) {
  test(`[009-AC19] a message to a sleeping server: ${wakes ? 'sent once when it wakes up' : 'an error after 90 seconds, never sent later'}`, async ({
    page,
    account,
    browser,
  }) => {
    const boris = await newPerson(browser);
    await page.goto(`/messages/${boris.username}`);
    await field(page).fill('Hello');
    const server = await sleepingServer(page);
    await page.clock.fastForward(16 * 60 * seconds);
    await send(page).click();
    await expect.poll(() => server.count('GET /api/health')).toBe(1);
    const sent = () => server.requests.filter((request) => request.startsWith('POST')).length;

    await page.clock.fastForward((wakes ? 5 : 91) * seconds);
    if (wakes) {
      await expect(waking(page)).toBeVisible();
      expect(sent()).toBe(0);
      await server.wake();
      await expect(messages(page)).toHaveCount(1);
      expect(sent()).toBe(1);
    } else {
      await expect(content(page).getByRole('alert')).toHaveText("Couldn't send. Check your connection and try again.");
      await server.wake();
      await page.clock.fastForward(10 * seconds);
      expect(sent()).toBe(0);
      await expect(field(page)).toHaveValue('Hello');
    }
    expect(await textsOf(boris.request, account!.username)).toEqual(wakes ? ['Hello'] : []);
  });
}
