import type { Route } from '@playwright/test';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import {
  addComment,
  alert,
  askToDelete,
  comments,
  commentsPanel,
  connectionLost,
  deleteQuestion,
  discardQuestion,
  field,
  inQuestion,
  loadError,
  openComments,
  openStill,
  savedComments,
  send,
  sendFailed,
  serverError,
  tooMany,
  unavailable,
} from './panels';
import { blue, red } from './pictures';
import { sleepingServer, wakingText } from './sleeping-server';
import { fakeStories, inViewer, newAuthor, openPhoto, publishStory, viewer } from './stories';

const none = 'No comments yet. Write the first one.';
const notDeleted = "Couldn't delete. Try again.";
const tryAgain = (page: Page) => commentsPanel(page).getByRole('button', { name: 'Try again' });
const count = (page: Page, n: number) => inViewer(page, `Comments: ${n}`);
const back = (page: Page) => page.evaluate(() => history.back());

test.describe('the list', () => {
  test('[010-AC78] a viewer sees the number, then names, texts and times, the newest first', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    const id = stories[0]!.id;
    const other = await newAuthor(playwright, []);
    await addComment(other.request, id, 'the first one');
    await addComment(request, id, 'in two\nlines');
    await openStill(page, username);

    await count(page, 2).click();

    await expect(commentsPanel(page)).toHaveAccessibleName('Comments: 2');
    await expect(comments(page)).toHaveCount(2);
    await expect(comments(page).first()).toContainText(username);
    await expect(comments(page).first().getByText('in two\nlines')).toBeVisible();
    await expect(comments(page).last()).toContainText(other.username);
    await expect(comments(page).last().getByText('the first one', { exact: true })).toBeVisible();
    await expect(comments(page).getByRole('time')).toHaveText(['just now', 'just now']);
  });

  test('[010-AC79] there are none, and it is not said while they load', async ({ page, account }) => {
    await publishStory(page.request);
    const held: Route[] = [];
    await page.route('**/api/stories/*/comments*', (route) => void held.push(route));
    await openStill(page, account!.username);
    await openComments(page);
    await expect(commentsPanel(page).getByRole('status', { name: 'Loading' })).toBeVisible();
    await expect(commentsPanel(page).getByText(none)).toHaveCount(0);

    await held[0]!.fallback();
    await expect(commentsPanel(page).getByText(none, { exact: true })).toBeVisible();
  });

  test('[010-AC63] it fails and is asked for again', async ({ page }) => {
    await fakeStories(page, { boris: 1 });
    const server = await fakeComments(page, 2);
    server.fails = true;
    await openStill(page, 'boris');
    await openComments(page);
    await expect(commentsPanel(page).getByText(loadError)).toBeVisible();
    await expect(commentsPanel(page).getByText(none)).toHaveCount(0);

    server.fails = false;
    await tryAgain(page).click();
    await expect(comments(page)).toHaveCount(2);
  });

  test('[010-AC78] [010-AC63] the next part comes by itself; when it fails, what is shown stays', async ({ page }) => {
    await fakeStories(page, { boris: 1 });
    const server = await fakeComments(page, 25);
    await openStill(page, 'boris');
    await openComments(page);
    await expect(comments(page)).toHaveCount(20);

    server.fails = true;
    await comments(page).last().scrollIntoViewIfNeeded();
    await expect(commentsPanel(page).getByText(loadError)).toBeVisible();
    await expect(comments(page)).toHaveCount(20);

    server.fails = false;
    await tryAgain(page).click();
    await expect(comments(page)).toHaveCount(25);
    expect(server.asked).toEqual(['', '20', '20']);
  });

  test('[010-AC63] it waits for a sleeping server', async ({ page }) => {
    await fakeStories(page, { boris: 1 });
    await fakeComments(page, 2);
    await page.clock.install();
    await openStill(page, 'boris');
    const server = await sleepingServer(page);
    const asked = page.waitForRequest('**/api/stories/*/comments*');
    await openComments(page);
    await asked;

    await page.clock.fastForward(5_000);
    await expect(commentsPanel(page).getByText(wakingText)).toBeVisible();

    await server.wake();
    await expect(comments(page)).toHaveCount(2);
  });

  test('[010-AC63] without internet it says so and loads when it returns', async ({ page, context }) => {
    await fakeStories(page, { boris: 1 });
    await fakeComments(page, 2);
    await openStill(page, 'boris');
    await context.setOffline(true);
    await openComments(page);
    await expect(commentsPanel(page).getByText('No internet connection')).toBeVisible();

    await context.setOffline(false);
    await expect(comments(page)).toHaveCount(2);
  });

  test('[010-AC88] HTML, scripts and links are plain text', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    const texts = ['<script>window.hacked = true</script>', '<img src=x onerror="window.hacked = true">', 'javascript:window.hacked=true'];
    for (const text of texts) await addComment(request, stories[0]!.id, text);
    await openStill(page, username);
    await openComments(page);

    for (const text of texts) await expect(commentsPanel(page).getByText(text, { exact: true })).toBeVisible();
    await expect(comments(page).locator('script, img, a')).toHaveCount(0);
    expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
  });
});

test.describe('writing', () => {
  test('[010-AC80] a new comment stands first, the number grows, the field is empty', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright, [[red], [blue]]);
    await addComment(request, stories[0]!.id, 'from the author');
    await openStill(page, username);
    await openComments(page);
    await expect(comments(page)).toHaveCount(1);

    await field(page).fill('  what a colour\nreally ');
    await send(page).click();

    await expect(comments(page)).toHaveCount(2);
    await expect(comments(page).first().getByText('what a colour\nreally')).toBeVisible();
    await expect(field(page)).toHaveValue('');
    await expect(field(page)).toBeFocused();
    await expect(commentsPanel(page)).toHaveAccessibleName('Comments: 2');
    expect(await savedComments(request, stories[0]!.id)).toEqual(['what a colour\nreally', 'from the author']);

    // nothing is lost, so nothing is asked; the number is remembered while the viewer is open
    await page.keyboard.press('Escape');
    await expect(commentsPanel(page)).toHaveCount(0);
    await expect(count(page, 2)).toBeFocused();
    await inViewer(page, 'Next').click();
    await expect(count(page, 0)).toBeVisible();
    await inViewer(page, 'Previous').click();
    await expect(count(page, 2)).toBeVisible();
  });

  for (const counted of ['before', 'after']) test(`[010-AC80] the number is right when the next part was counted ${counted} a comment that is sent meanwhile`, async ({ page }) => {
    await fakeStories(page, { boris: 1 });
    const server = await fakeComments(page, 25);
    const held: Route[] = [];
    await page.route('**/api/stories/*/comments?after=20', (route) => (held.length === 0 ? void held.push(route) : route.fallback()));
    await page.route('**/api/stories/*/comments', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 201, json: server.add('new') }) : route.fallback()));
    await openStill(page, 'boris');
    await openComments(page);
    await expect(comments(page)).toHaveCount(20);
    await comments(page).last().scrollIntoViewIfNeeded();
    await expect.poll(() => held.length).toBe(1);

    const part = { count: counted === 'before' ? 25 : 26, comments: server.all.slice(20), next: null };
    await field(page).fill('new');
    await send(page).click();
    await expect(commentsPanel(page)).toHaveAccessibleName('Comments: 26');
    await held[0]!.fulfill({ json: part });

    await expect(comments(page)).toHaveCount(26);
    await expect(commentsPanel(page)).toHaveAccessibleName('Comments: 26');
    await expect(comments(page).filter({ hasText: /new$/ })).toHaveCount(1);
  });

  test('[010-AC80] a comment sent while the list could not be loaded is seen too', async ({ page, playwright }) => {
    const { username } = await newAuthor(playwright);
    let fails = true;
    await page.route('**/api/stories/*/comments*', (route) => (fails && route.request().method() === 'GET' ? serverError(route) : route.fallback()));
    await openStill(page, username);
    await openComments(page);
    await expect(commentsPanel(page).getByText(loadError)).toBeVisible();
    fails = false;

    await field(page).fill('hello');
    await send(page).click();

    await expect(comments(page)).toHaveCount(1);
    await expect(commentsPanel(page)).toHaveAccessibleName('Comments: 1');
  });

  test('[010-AC68] a watched Story can be read, commented and cleaned of one\'s own comment', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright, [[red], [blue]]);
    const id = stories[0]!.id;
    await openStill(page, username);
    expect((await page.request.put(`${webUrl}/api/stories/${id}/view`)).status()).toBe(204);
    await inViewer(page, 'Next').click();
    await inViewer(page, 'Previous').click();
    await expect(openPhoto(page)).toBeVisible();

    await openComments(page);
    await field(page).fill('hello');
    await send(page).click();
    await expect(comments(page)).toHaveCount(1);
    expect(await savedComments(request, id)).toEqual(['hello']);

    await askToDelete(page, 'hello');
    await inQuestion(page, 'Delete').click();
    // the question hides the comments behind it until the server has answered
    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(comments(page)).toHaveCount(0);
    expect(await savedComments(request, id)).toEqual([]);
  });

  test('[010-AC81] an empty one is not sent, one that is too long is not sent and not cut', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    const sent = countSent(page);
    await openStill(page, username);
    await openComments(page);
    await expect(send(page)).toBeDisabled();
    await field(page).fill(' \n ');
    await expect(send(page)).toBeDisabled();

    await field(page).fill('🙂'.repeat(2201));
    await expect(commentsPanel(page).getByText('No more than 2,200 characters', { exact: true })).toBeVisible();
    await expect(field(page)).toHaveValue('🙂'.repeat(2201));
    await expect(send(page)).toBeDisabled();
    expect(sent).toEqual([]);

    await field(page).fill(` ${'🙂'.repeat(2200)} `);
    await expect(commentsPanel(page).getByText('No more than 2,200 characters')).toHaveCount(0);
    await send(page).click();
    await expect(comments(page)).toHaveCount(1);
    expect(await savedComments(request, stories[0]!.id)).toEqual(['🙂'.repeat(2200)]);
  });

  test('[010-AC82] a failure of the server and silence: the text stays', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    await page.clock.install();
    let answer: (route: Route) => unknown = serverError;
    await page.route('**/api/stories/*/comments', (route) => (route.request().method() === 'POST' ? answer(route) : route.fallback()));
    await openStill(page, username);
    await openComments(page);
    await field(page).fill('hello');

    await send(page).click();
    await expect(alert(page)).toHaveText(sendFailed);
    await expect(field(page)).toHaveValue('hello');

    let held = 0;
    answer = () => (held += 1);
    await send(page).click();
    await expect.poll(() => held).toBe(1);
    await expect(alert(page)).toHaveCount(0);
    // it is being sent: the panel stays, whatever is pressed
    await expect(send(page)).toBeDisabled();
    await page.keyboard.press('Escape');
    await back(page);
    await expect(commentsPanel(page)).toBeVisible();
    await expect(discardQuestion(page)).toHaveCount(0);
    await page.clock.fastForward(11_000);
    await expect(alert(page)).toHaveText(sendFailed);

    answer = (route) => route.fallback();
    await send(page).click();
    await expect(comments(page)).toHaveCount(1);
    await expect(field(page)).toHaveValue('');
    expect(await savedComments(request, stories[0]!.id)).toEqual(['hello']);
  });

  test('[010-AC82] without internet it is not sent, and not by itself later', async ({ page, context, playwright }) => {
    const { username } = await newAuthor(playwright);
    const sent = countSent(page);
    await openStill(page, username);
    await openComments(page);
    await expect(commentsPanel(page).getByText(none)).toBeVisible();
    await field(page).fill('hello');
    await context.setOffline(true);
    await send(page).click();
    await expect(alert(page).filter({ hasText: connectionLost })).toBeVisible();
    await expect(field(page)).toHaveValue('hello');

    await context.setOffline(false);
    await page.waitForTimeout(1_000);
    expect(sent).toEqual([]);
    await send(page).click();
    await expect(comments(page)).toHaveCount(1);
  });

  test('[010-AC82] a lost answer: the same text again gives one comment', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    let lost = false;
    await page.route('**/api/stories/*/comments', async (route) => {
      if (lost || route.request().method() !== 'POST') return route.fallback();
      lost = true;
      await route.fetch();
      await route.abort('connectionreset');
    });
    await openStill(page, username);
    await openComments(page);
    await field(page).fill('hello');
    await send(page).click();
    await expect(alert(page)).toHaveText(sendFailed);
    // changed and changed back: it is still the same text
    await field(page).fill('hello there');
    await field(page).fill('hello ');

    await send(page).click();

    await expect(comments(page)).toHaveCount(1);
    await expect(commentsPanel(page)).toHaveAccessibleName('Comments: 1');
    expect(await savedComments(request, stories[0]!.id)).toEqual(['hello']);

    // sent on purpose, the same words are another comment
    await field(page).fill('hello');
    await send(page).click();
    await expect(comments(page)).toHaveCount(2);
  });

  test('[010-AC89] the 21st in a minute is refused with a message', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    const id = stories[0]!.id;
    for (let i = 0; i < 20; i++) await addComment(page.request, id, `comment ${i}`);
    await openStill(page, username);
    await openComments(page);
    await field(page).fill('one more');
    await send(page).click();

    await expect(alert(page)).toHaveText(tooMany);
    await expect(field(page)).toHaveValue('one more');
    expect(await savedComments(request, id)).not.toContain('one more');
  });

  test('[010-AC64] of a deleted Story: it is unavailable, without «Try again», the next one opens', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright, [[red], [blue]]);
    await openStill(page, username);
    await openComments(page);
    await expect(commentsPanel(page).getByText(none)).toBeVisible();
    expect((await request.delete(`${webUrl}/api/stories/${stories[0]!.id}`)).status()).toBe(204);

    await field(page).fill('hello');
    await send(page).click();
    await expect(alert(page)).toHaveText(unavailable);
    await expect(tryAgain(page)).toHaveCount(0);

    await page.keyboard.press('Escape');
    await inQuestion(page, 'Discard').click();
    // the list itself says the same when it is opened again
    await openComments(page);
    await expect(commentsPanel(page).getByText(unavailable, { exact: true })).toBeVisible();
    await expect(tryAgain(page)).toHaveCount(0);

    await page.keyboard.press('Escape');
    await inViewer(page, 'Next').click();
    await openComments(page);
    await expect(commentsPanel(page).getByText(none)).toBeVisible();
  });
});

test.describe('unsent text', () => {
  const ways = [
    ['the cross', (page: Page) => commentsPanel(page).getByRole('button', { name: 'Close' }).click()],
    ['Escape', (page: Page) => page.keyboard.press('Escape')],
    ['«Back»', back],
  ] as const;

  for (const [name, leave] of ways) {
    test(`[010-AC87] ${name} asks before it is lost`, async ({ page }) => {
      await fakeStories(page, { boris: 1 });
      await fakeComments(page, 1);
      await openStill(page, 'boris');
      await openComments(page);
      await field(page).fill('hello');

      await leave(page);
      await expect(discardQuestion(page)).toBeVisible();
      await inQuestion(page, 'Cancel').click();
      await expect(field(page)).toHaveValue('hello');

      await leave(page);
      await inQuestion(page, 'Discard').click();
      await expect(commentsPanel(page)).toHaveCount(0);
      await expect(viewer(page)).toBeVisible();

      // the text is gone, so nobody asks any more
      await openComments(page);
      await expect(field(page)).toHaveValue('');
      await leave(page);
      await expect(commentsPanel(page)).toHaveCount(0);
      await expect(discardQuestion(page)).toHaveCount(0);
      await expect(viewer(page)).toBeVisible();

      // «Back» closes the viewer as before
      await back(page);
      await expect(page).toHaveURL('/');
      await expect(viewer(page)).toHaveCount(0);
    });
  }

  test('[010-AC87] Escape in the first moments after the comments open does not close the viewer', async ({ page }) => {
    await fakeStories(page, { boris: 1 });
    await fakeComments(page, 1);
    await openStill(page, 'boris');
    // presses the button and, so many steps later, Escape: faster than any hand
    const openAndEscape = (steps: number) =>
      count(page, 0).or(count(page, 1)).evaluate(async (button: HTMLElement, steps) => {
        button.click();
        for (let i = 0; i < steps; i++) await (i < 5 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve)));
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      }, steps);

    for (const steps of [1, 3, 5, 6, 7, 9]) {
      await openAndEscape(steps);
      await page.waitForTimeout(150);
      await expect(page.locator('[data-bar]'), `${steps} steps`).toHaveCount(1);
      if (await commentsPanel(page).count()) await page.keyboard.press('Escape');
      await expect(commentsPanel(page)).toHaveCount(0);
      await expect(viewer(page)).toBeVisible();
    }
  });

  test('[010-AC53] with the comments, the field or a question open the Story stands still', async ({ page }) => {
    await fakeStories(page, { boris: 2 });
    await fakeComments(page, 1);
    await page.goto('/stories/boris');
    await expect(openPhoto(page)).toBeVisible();
    await openComments(page);
    await expect(comments(page)).toHaveCount(1);

    await expectStill(page);
    await field(page).fill('hello');
    // the arrow keys move the cursor and not the Stories
    await page.keyboard.press('ArrowLeft');
    await expectStill(page);
    await page.keyboard.press('Escape');
    await expect(discardQuestion(page)).toBeVisible();
    await expectStill(page);
    await inQuestion(page, 'Cancel').click();
    await askToDelete(page, 'comment 1');
    await expect(deleteQuestion(page)).toBeVisible();
    await expectStill(page);
    await inQuestion(page, 'Cancel').click();

    await field(page).fill('');
    await page.keyboard.press('Escape');
    await expect(openPhoto(page)).toHaveAttribute('src', /boris-1$/);
    // and goes on
    await expect(openPhoto(page)).toHaveAttribute('src', /boris-2$/, { timeout: 7_000 });
  });
});

test.describe('deleting', () => {
  test('[010-AC83] [010-AC84] one deletes one\'s own comment after a question; foreign ones have no button', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    const id = stories[0]!.id;
    await addComment(request, id, 'foreign');
    await addComment(page.request, id, 'mine');
    await openStill(page, username);
    await openComments(page);
    await expect(comments(page)).toHaveCount(2);
    await expect(comments(page).filter({ hasText: 'foreign' }).getByRole('button')).toHaveCount(0);

    await askToDelete(page, 'mine');
    await inQuestion(page, 'Cancel').click();
    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(comments(page)).toHaveCount(2);

    await askToDelete(page, 'mine');
    await inQuestion(page, 'Delete').click();

    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(comments(page)).toHaveCount(1);
    await expect(commentsPanel(page)).toHaveAccessibleName('Comments: 1');
    // the button that asked is gone, the focus stays in the panel
    await page.waitForTimeout(100);
    expect(await commentsPanel(page).evaluate((panel) => panel.contains(document.activeElement))).toBe(true);
    expect(await savedComments(request, id)).toEqual(['foreign']);
    await page.keyboard.press('Escape');
    await expect(count(page, 1)).toBeVisible();
  });

  test('[010-AC83] the author of the Story deletes a foreign comment', async ({ page, playwright, account }) => {
    const { id } = await publishStory(page.request);
    const other = await newAuthor(playwright, []);
    await addComment(other.request, id, 'foreign');
    await openStill(page, account!.username);
    await openComments(page);

    await askToDelete(page, 'foreign');
    await inQuestion(page, 'Delete').click();

    await expect(commentsPanel(page).getByText(none)).toBeVisible();
    expect(await savedComments(other.request, id)).toEqual([]);
  });

  test('[010-AC85] a comment that was already deleted in another tab goes without an error', async ({ page, playwright }) => {
    const { username, stories } = await newAuthor(playwright);
    const { id } = await addComment(page.request, stories[0]!.id, 'mine');
    await openStill(page, username);
    await openComments(page);
    await askToDelete(page, 'mine');
    expect((await page.request.delete(`${webUrl}/api/stories/${stories[0]!.id}/comments/${id}`)).status()).toBe(204);

    await inQuestion(page, 'Delete').click();

    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(commentsPanel(page).getByText(none)).toBeVisible();
  });

  test('[010-AC86] a failure of the server and no internet: the comment stays', async ({ page, context, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    await addComment(page.request, stories[0]!.id, 'mine');
    await page.route('**/api/stories/*/comments/*', serverError);
    await openStill(page, username);
    await openComments(page);
    await askToDelete(page, 'mine');

    await inQuestion(page, 'Delete').click();
    await expect(deleteQuestion(page).getByRole('alert')).toHaveText(notDeleted);

    await page.unroute('**/api/stories/*/comments/*', serverError);
    await context.setOffline(true);
    await inQuestion(page, 'Delete').click();
    await expect(deleteQuestion(page).getByRole('alert')).toHaveText(connectionLost);
    await context.setOffline(false);
    await page.waitForTimeout(500);
    expect(await savedComments(request, stories[0]!.id)).toEqual(['mine']);

    // «Back» is «Cancel» here
    await back(page);
    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(comments(page)).toHaveCount(1);
  });

  test('[010-AC64] when the Story was deleted meanwhile, the question says that it is unavailable', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    await addComment(page.request, stories[0]!.id, 'mine');
    await openStill(page, username);
    await openComments(page);
    await askToDelete(page, 'mine');
    await request.delete(`${webUrl}/api/stories/${stories[0]!.id}`);

    await inQuestion(page, 'Delete').click();
    await expect(deleteQuestion(page).getByRole('alert')).toHaveText(unavailable);
  });
});

test('[010-AC78] in Russian the site speaks Russian, the comments stay as they are', async ({ page, playwright }) => {
  const { username, stories, request } = await newAuthor(playwright);
  await addComment(request, stories[0]!.id, 'left as it is');
  await prefer(page.request, { locale: 'ru' });
  await page.goto(`/stories/${username}`);
  await page.getByRole('button', { name: 'Комментарии: 1', exact: true }).click();

  const panel = page.getByRole('dialog', { name: 'Комментарии: 1' });
  await expect(panel.getByText('left as it is')).toBeVisible();
  await expect(panel.getByRole('time')).toHaveText('только что');
  await expect(panel.getByRole('textbox', { name: 'Добавьте комментарий' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Отправить' })).toBeVisible();
});

// the bar of the open Story does not move; everything but the open window is hidden from the roles
async function expectStill(page: Page) {
  const filled = () => page.locator('[data-bar] > span').first().evaluate((bar) => bar.getBoundingClientRect().width);
  const before = await filled();
  await page.waitForTimeout(400);
  expect(await filled()).toBe(before);
}

// the comments that the page has tried to send
function countSent(page: Page) {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/comments')) sent.push(request.url());
  });
  return sent;
}

// Answers for the comments as the server does, with so many of them. The test can make it fail.
async function fakeComments(page: Page, total: number) {
  const all = Array.from({ length: total }, (_, i) => ({
    id: `comment-${i + 1}`,
    author: 'vera',
    authorAvatar: null,
    text: `comment ${i + 1}`,
    createdAt: new Date().toISOString(),
    mayDelete: true,
  }));
  const add = (text: string) => {
    const comment = { ...all[0]!, id: text, text };
    all.unshift(comment);
    return comment;
  };
  const server = { asked: [] as string[], fails: false, all, add };
  await page.route('**/api/stories/*/comments*', async (route) => {
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    server.asked.push(after);
    if (server.fails) return serverError(route);
    const end = Number(after) + 20;
    await route.fulfill({ json: { count: all.length, comments: all.slice(Number(after), end), next: end < all.length ? String(end) : null } });
  });
  return server;
}
