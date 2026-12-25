import { caption, createWindow, inWindow, openCaption, picture } from './create-window';
import { expect, test, type Page } from './fixtures';
import { png } from './pictures';
import { onlyPostsOf } from './posts';
import { sleepingServer, wakingText } from './sleeping-server';

const sendFailed = "Couldn't send. Check your connection and try again.";
const seconds = 1000;

const waking = (page: Page) => createWindow(page).getByText(wakingText, { exact: true });
const posts = (page: Page) => page.getByRole('main').getByRole('article');
const alert = (page: Page) => createWindow(page).getByRole('alert');

test.beforeEach(async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  await page.clock.install();
});

// The person writes the caption for so long that the server falls asleep.
async function openLong(page: Page) {
  await openCaption(page, [picture('a.png', png(300, 300))]);
  await caption(page).fill('a quiet evening');
  const server = await sleepingServer(page);
  await page.clock.fastForward(16 * 60 * seconds);
  return server;
}

type Server = Awaited<ReturnType<typeof sleepingServer>>;
const sent = (server: Server) => [server.count('POST /api/photos'), server.count('POST /api/posts')];

test('[005-AC72] the message comes after 5 seconds, and after waking up the post is published once', async ({ page }) => {
  const server = await openLong(page);
  await inWindow(page, 'Share').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await expect(createWindow(page).getByText('Sharing… 0 of 1')).toBeVisible();
  await page.clock.fastForward(4 * seconds);
  await expect(waking(page)).toHaveCount(0);

  await page.clock.fastForward(1 * seconds);
  await expect(waking(page)).toBeVisible();
  expect(sent(server)).toEqual([0, 0]);

  await server.wake();
  await expect(createWindow(page)).toHaveCount(0);
  await expect(posts(page)).toHaveCount(1);
  expect(sent(server)).toEqual([1, 1]);
});

test('[005-AC73] after 90 seconds it is an error, and nothing is published later', async ({ page }) => {
  const server = await openLong(page);
  await inWindow(page, 'Share').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await page.clock.fastForward(85 * seconds);
  await page.waitForTimeout(300);
  await expect(alert(page)).toHaveCount(0);

  await page.clock.fastForward(6 * seconds);
  await expect(alert(page)).toContainText(sendFailed);
  await expect(caption(page)).toHaveValue('a quiet evening');
  await expect(caption(page)).toBeEditable();

  await server.wake();
  await page.clock.fastForward(60 * seconds);
  await page.waitForTimeout(500);
  expect(sent(server)).toEqual([0, 0]);

  await inWindow(page, 'Try again').click();
  await expect(posts(page)).toHaveCount(1);
});

test('[005-AC78] «Cancel» while the server wakes up: nothing is sent afterwards', async ({ page }) => {
  const server = await openLong(page);
  await inWindow(page, 'Share').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);

  await inWindow(page, 'Cancel').click();

  await expect(inWindow(page, 'Share')).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
  await expect(caption(page)).toBeEditable();
  await server.wake();
  await page.clock.fastForward(60 * seconds);
  await page.waitForTimeout(500);
  expect(sent(server)).toEqual([0, 0]);
});

test('[005-AC86] «Cancel» during the repeat stops only the repeat', async ({ page }) => {
  await openCaption(page, [picture('a.png', png(300, 300))]);
  await caption(page).fill('a quiet evening');
  let lost = false;
  await page.route('**/api/posts', async (route) => {
    if (lost) return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort('connectionreset');
  });
  await inWindow(page, 'Share').click();
  await expect(alert(page)).toContainText(sendFailed);

  // no answer: the server may be asleep, so the repeat waits for it first
  const server = await sleepingServer(page);
  await inWindow(page, 'Try again').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await inWindow(page, 'Cancel').click();

  // the post may exist: the window is locked as before
  await expect(inWindow(page, 'Try again')).toBeVisible();
  await expect(inWindow(page, 'Share')).toHaveCount(0);
  await expect(inWindow(page, 'Back')).toHaveCount(0);
  await expect(caption(page)).not.toBeEditable();

  await server.wake();
  await inWindow(page, 'Try again').click();
  await expect(createWindow(page)).toHaveCount(0);
  await expect(posts(page)).toHaveCount(1);
});
