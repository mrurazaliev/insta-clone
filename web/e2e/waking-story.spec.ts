import { picture } from './create-window';
import { expect, test, type Page } from './fixtures';
import { png } from './pictures';
import { sleepingServer, wakingText } from './sleeping-server';
import { chooseFile, framed, hasRing, inStoryWindow, openStoryWindow, own, savedStories, storyWindow } from './stories';

const sendFailed = "Couldn't send. Check your connection and try again.";
const seconds = 1000;

const waking = (page: Page) => storyWindow(page).getByText(wakingText, { exact: true });
const alert = (page: Page) => storyWindow(page).getByRole('alert');
const sharing = (page: Page) => storyWindow(page).getByText('Sharing…');

test.beforeEach(({ page }) => page.clock.install());

async function openReady(page: Page) {
  await openStoryWindow(page);
  await chooseFile(page, picture('a.png', png(90, 160)));
  await expect(framed(page, 'a.png')).toBeVisible();
}

// The person looks at the photo for so long that the server falls asleep.
async function openLong(page: Page) {
  await openReady(page);
  const server = await sleepingServer(page);
  await page.clock.fastForward(16 * 60 * seconds);
  return server;
}

type Server = Awaited<ReturnType<typeof sleepingServer>>;
const sent = (server: Server) => [server.count('POST /api/story-files'), server.count('POST /api/stories')];

test('[010-AC37] the message comes after 5 seconds, and after waking up the Story is published once', async ({ page, account }) => {
  const server = await openLong(page);
  await inStoryWindow(page, 'Share').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await expect(sharing(page)).toBeVisible();
  await page.clock.fastForward(4 * seconds);
  await expect(waking(page)).toHaveCount(0);

  await page.clock.fastForward(1 * seconds);
  await expect(waking(page)).toBeVisible();
  expect(sent(server)).toEqual([0, 0]);
  // the window stays while it waits
  await page.keyboard.press('Escape');
  await expect(sharing(page)).toBeVisible();

  await server.wake();
  await expect(storyWindow(page)).toHaveCount(0);
  await expect.poll(() => hasRing(own(page))).toBe(true);
  expect(sent(server)).toEqual([1, 1]);
  expect(await savedStories(page.request, account!.username)).toHaveLength(1);
});

test('[010-AC38] after 90 seconds it is an error, and nothing is published later', async ({ page, account }) => {
  const server = await openLong(page);
  await inStoryWindow(page, 'Share').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await page.clock.fastForward(85 * seconds);
  await page.waitForTimeout(300);
  await expect(alert(page)).toHaveCount(0);

  await page.clock.fastForward(6 * seconds);
  await expect(alert(page)).toContainText(sendFailed);
  await expect(framed(page, 'a.png')).toBeVisible();
  await expect(inStoryWindow(page, 'Another file')).toBeEnabled();

  await server.wake();
  await page.clock.fastForward(60 * seconds);
  await page.waitForTimeout(500);
  expect(sent(server)).toEqual([0, 0]);

  await inStoryWindow(page, 'Try again').click();
  await expect(storyWindow(page)).toHaveCount(0);
  expect(await savedStories(page.request, account!.username)).toHaveLength(1);
});

test('[010-AC29] «Cancel» while the server wakes up: nothing is sent afterwards', async ({ page }) => {
  const server = await openLong(page);
  await inStoryWindow(page, 'Share').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);

  await inStoryWindow(page, 'Cancel').click();

  await expect(inStoryWindow(page, 'Share')).toBeEnabled();
  await expect(alert(page)).toHaveCount(0);
  await expect(framed(page, 'a.png')).toBeVisible();
  await server.wake();
  await page.clock.fastForward(60 * seconds);
  await page.waitForTimeout(500);
  expect(sent(server)).toEqual([0, 0]);
});

test('[010-AC34] «Cancel» during the repeat stops only the repeat', async ({ page, account }) => {
  await openReady(page);
  let lost = false;
  await page.route('**/api/stories', async (route) => {
    if (lost) return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort('connectionreset');
  });
  await inStoryWindow(page, 'Share').click();
  await expect(alert(page)).toContainText(sendFailed);

  // no answer: the server may be asleep, so the repeat waits for it first
  const server = await sleepingServer(page);
  await inStoryWindow(page, 'Try again').click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await inStoryWindow(page, 'Cancel').click();

  // the Story may exist: the window is locked as before
  await expect(inStoryWindow(page, 'Try again')).toBeVisible();
  await expect(inStoryWindow(page, 'Share')).toHaveCount(0);
  await expect(inStoryWindow(page, 'Another file')).toHaveCount(0);

  await server.wake();
  await inStoryWindow(page, 'Try again').click();
  await expect(storyWindow(page)).toHaveCount(0);
  await expect.poll(() => hasRing(own(page))).toBe(true);
  expect(await savedStories(page.request, account!.username)).toHaveLength(1);
});
