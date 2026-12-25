import { expect, test, type Page } from './fixtures';
import {
  addComment,
  askToDelete,
  comments,
  commentsPanel,
  deleteQuestion,
  discardQuestion,
  field,
  inQuestion,
  openComments,
  openStill,
  savedComments,
  send,
  sendFailed,
} from './panels';
import { sleepingServer, wakingText } from './sleeping-server';
import { newAuthor } from './stories';

const seconds = 1000;

test.beforeEach(({ page }) => page.clock.install());

const cases = [
  {
    name: 'sending a comment',
    method: 'POST',
    error: sendFailed,
    window: commentsPanel,
    start: (page: Page) => field(page).fill('new'),
    again: (page: Page) => send(page).click(),
    // from new to old
    before: ['old'],
    after: ['new', 'old'],
  },
  {
    name: 'deleting a comment',
    method: 'DELETE',
    error: "Couldn't delete. Try again.",
    window: deleteQuestion,
    start: (page: Page) => askToDelete(page, 'old'),
    again: (page: Page) => inQuestion(page, 'Delete').click(),
    before: ['old'],
    after: [],
  },
];

for (const { name, method, error, window, start, again, before, after } of cases) {
  // the comments have been open so long that the server fell asleep
  async function begin(page: Page, playwright: Parameters<typeof newAuthor>[0]) {
    const { username, stories, request } = await newAuthor(playwright);
    await addComment(page.request, stories[0]!.id, 'old');
    await openStill(page, username);
    await openComments(page);
    await expect(comments(page)).toHaveCount(1);
    await start(page);
    await page.clock.fastForward(16 * 60 * seconds);
    const server = await sleepingServer(page);
    await again(page);
    await expect.poll(() => server.count('GET /api/health')).toBe(1);
    const changes = () => server.requests.filter((sent) => sent.startsWith(method)).length;
    return { server, changes, saved: () => savedComments(request, stories[0]!.id) };
  }

  test(`[010-AC37] ${name} waits for a sleeping server and happens once`, async ({ page, playwright }) => {
    const { server, changes, saved } = await begin(page, playwright);
    await page.clock.fastForward(4 * seconds);
    await expect(window(page).getByText(wakingText)).toHaveCount(0);
    await page.clock.fastForward(1 * seconds);
    await expect(window(page).getByText(wakingText)).toBeVisible();
    expect(changes()).toBe(0);

    await server.wake();

    // behind a question the list would look empty
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(comments(page)).toHaveCount(after.length);
    expect(changes()).toBe(1);
    expect(await saved()).toEqual(after);
  });

  test(`[010-AC38] ${name}: an error after 90 seconds, and nothing happens later`, async ({ page, playwright }) => {
    const { server, changes, saved } = await begin(page, playwright);
    await page.clock.fastForward(85 * seconds);
    await page.waitForTimeout(300);
    await expect(window(page).getByRole('alert')).toHaveCount(0);

    await page.clock.fastForward(6 * seconds);
    await expect(window(page).getByRole('alert')).toHaveText(error);

    await server.wake();
    await page.clock.fastForward(60 * seconds);
    await page.waitForTimeout(500);
    expect(changes()).toBe(0);
    expect(await saved()).toEqual(before);

    await again(page);
    // behind a question the list would look empty
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(comments(page)).toHaveCount(after.length);
    expect(await saved()).toEqual(after);
  });
}

test('[010-AC87] a comment that waits for the server is not sent after «Discard»', async ({ page, playwright }) => {
  const { username, stories, request } = await newAuthor(playwright);
  await openStill(page, username);
  await openComments(page);
  await field(page).fill('new');
  await page.clock.fastForward(16 * 60 * seconds);
  const server = await sleepingServer(page);
  await send(page).click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);

  await page.keyboard.press('Escape');
  await expect(discardQuestion(page)).toBeVisible();
  await inQuestion(page, 'Discard').click();
  await expect(commentsPanel(page)).toHaveCount(0);

  await server.wake();
  await page.clock.fastForward(60 * seconds);
  await page.waitForTimeout(500);
  expect(await savedComments(request, stories[0]!.id)).toEqual([]);
});
