import { expect, test, type Locator, type Page } from './fixtures';
import { choose, deleteQuestion, discard, editWindow, field, openOwn, posts, save } from './own-post';
import { sleepingServer, wakingText } from './sleeping-server';

const seconds = 1000;

test.beforeEach(({ page }) => page.clock.install());

type Case = { name: string; method: string; error: string; window: (page: Page) => Locator; start: (page: Page) => Promise<void>; again: (page: Page) => Locator; done: (page: Page) => Promise<void> };

const yes = (page: Page) => deleteQuestion(page).getByRole('button', { name: 'Delete' });

const cases: Case[] = [
  {
    name: 'saving a caption',
    method: 'PATCH',
    error: "Couldn't save. Try again.",
    window: editWindow,
    start: async (page) => {
      await choose(page, 'Edit caption');
      await field(page).fill('a new caption');
    },
    again: save,
    done: (page) => expect(posts(page).getByRole('paragraph')).toHaveText('a new caption'),
  },
  {
    name: 'deleting',
    method: 'DELETE',
    error: "Couldn't delete. Try again.",
    window: deleteQuestion,
    start: (page) => choose(page, 'Delete'),
    again: yes,
    done: (page) => expect(posts(page)).toHaveCount(0),
  },
];

for (const { name, method, error, window, start, again, done } of cases) {
  // the page has been open so long that the server fell asleep
  async function begin(page: Page, author: string) {
    const { id } = await openOwn(page, author);
    await start(page);
    const server = await sleepingServer(page);
    await page.clock.fastForward(16 * 60 * seconds);
    await again(page).click();
    await expect.poll(() => server.count('GET /api/health')).toBe(1);
    return { server, changes: () => server.count(`${method} /api/posts/${id}`) };
  }

  test(`[005-AC72] ${name} waits for a sleeping server and happens once`, async ({ page, account }) => {
    const { server, changes } = await begin(page, account!.username);
    await page.clock.fastForward(4 * seconds);
    await expect(window(page).getByText(wakingText)).toHaveCount(0);
    await page.clock.fastForward(1 * seconds);
    await expect(window(page).getByText(wakingText)).toBeVisible();
    expect(changes()).toBe(0);

    await server.wake();

    await expect(window(page)).toHaveCount(0);
    await done(page);
    expect(changes()).toBe(1);
  });

  test(`[005-AC73] ${name}: an error after 90 seconds, and nothing happens later`, async ({ page, account }) => {
    const { server, changes } = await begin(page, account!.username);
    await page.clock.fastForward(85 * seconds);
    await page.waitForTimeout(300);
    await expect(window(page).getByRole('alert')).toHaveCount(0);

    await page.clock.fastForward(6 * seconds);
    await expect(window(page).getByRole('alert')).toHaveText(error);

    await server.wake();
    await page.clock.fastForward(60 * seconds);
    await page.waitForTimeout(500);
    expect(changes()).toBe(0);
    await again(page).click();
    await done(page);
  });

  test(`[005-AC85] ${name} can be given up while the server wakes up`, async ({ page, account }) => {
    const { server, changes } = await begin(page, account!.username);

    if (method === 'PATCH') {
      await editWindow(page).getByRole('button', { name: 'Close' }).click();
      await discard(page).getByRole('button', { name: 'Discard' }).click();
    } else {
      await deleteQuestion(page).getByRole('button', { name: 'Cancel' }).click();
    }
    await expect(window(page)).toHaveCount(0);

    await server.wake();
    await page.clock.fastForward(60 * seconds);
    await page.waitForTimeout(500);
    expect(changes()).toBe(0);
    await expect(posts(page).getByRole('paragraph')).toHaveText('the old caption');
  });
}
