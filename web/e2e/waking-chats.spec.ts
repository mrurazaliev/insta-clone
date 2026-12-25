import { newPerson } from './chats';
import { expect, test, type Page } from './fixtures';
import { sleepingServer, wakingText } from './sleeping-server';

const loadError = "Couldn't load. Check your connection and try again.";
const seconds = 1000;

const content = (page: Page) => page.getByRole('main');
const waking = (page: Page) => content(page).getByText(wakingText, { exact: true });

test.beforeEach(({ page }) => page.clock.install());

test('[009-AC20] «Messages» waits for a sleeping server', async ({ page }) => {
  const server = await sleepingServer(page);
  await page.goto('/messages');
  await expect.poll(() => server.count('GET /api/chats')).toBe(1);
  await expect(content(page).getByRole('status', { name: 'Loading' })).toBeVisible();

  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();

  await server.wake();
  await expect(content(page).getByText('Your chats will appear here.')).toBeVisible();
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
  await expect(content(page).getByText('Your chats will appear here.')).toBeVisible();
});

test('[009-AC20] a chat waits for a sleeping server', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  const server = await sleepingServer(page);
  await page.goto(`/messages/${boris.username}`);
  await expect.poll(() => server.count(`GET /api/chats/with/${boris.username}`)).toBe(1);
  await expect(content(page).getByRole('status', { name: 'Loading' })).toBeVisible();

  await page.clock.fastForward(5 * seconds);
  await expect(waking(page)).toBeVisible();

  await server.wake();
  await expect(content(page).getByText('No messages yet. Write the first one.')).toBeVisible();
});
