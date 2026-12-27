import type { Route } from '@playwright/test';
import { expect, test, webUrl, type Page } from './fixtures';
import { connectionLost, deleteQuestion, inQuestion, loadError, sendFailed, serverError, tooMany } from './panels';
import { publish } from './posts';
import { addComment, alert, askToDelete, comments, commentsButton, fakeComments, field, none, otherPerson, savedComments, section, send } from './reactions';
import { goInside, openSite, sleepingServer, unanswered, wakingText } from './sleeping-server';

const listAddress = '**/api/posts/*/comments*';
const seconds = 1000;
const tryAgain = (page: Page) => section(page).getByRole('button', { name: 'Try again' });

test.describe('the list', () => {
  test('[006-AC6] names with links, texts and times, the newest first', async ({ page, playwright, account }) => {
    const other = await otherPerson(playwright);
    const { id } = await publish(other.request);
    await addComment(other.request, id, 'the first one');
    await addComment(page.request, id, 'in two\nlines');

    await page.goto(`/p/${id}`);

    await expect(comments(page)).toHaveCount(2);
    await expect(section(page)).toHaveAccessibleName('Comments: 2');
    await expect(comments(page).first().getByText('in two\nlines')).toBeVisible();
    await expect(comments(page).first().getByRole('link', { name: account!.username })).toHaveAttribute('href', `/${account!.username}`);
    await expect(comments(page).last().getByText('the first one', { exact: true })).toBeVisible();
    await expect(comments(page).getByRole('time')).toHaveText(['just now', 'just now']);

    await comments(page).last().getByRole('link', { name: other.username }).click();
    await expect(page).toHaveURL(`/${other.username}`);
  });

  test('[006-AC13] it loads, fails and is asked for again; the post is seen all the time', async ({ page }) => {
    const { id } = await publish(page.request, { caption: 'the caption' });
    const held: Route[] = [];
    const hold = (route: Route) => void held.push(route);
    // the opening screen stands over the first page
    await openSite(page);
    await page.route(listAddress, hold);
    await goInside(page, `/p/${id}`);
    await expect(section(page).getByRole('status', { name: 'Loading' })).toBeVisible();
    await expect(page.getByText('the caption')).toBeVisible();
    await expect(none(page)).toHaveCount(0);

    await serverError(held[0]!);
    await expect(section(page).getByText(loadError)).toBeVisible();
    await expect(page.getByText('the caption')).toBeVisible();
    await expect(none(page)).toHaveCount(0);

    await page.unroute(listAddress, hold);
    await tryAgain(page).click();
    await expect(none(page)).toBeVisible();
  });

  test('[006-AC13] it waits for a sleeping server', async ({ page }) => {
    // the question about news every 3 seconds would show an awake server
    await page.route('**/api/chats/news', (route) => route.abort());
    const { id } = await publish(page.request);
    await page.clock.install();
    await openSite(page);
    const held: Route[] = [];
    await page.route(listAddress, (route) => void held.push(route));
    const requests = unanswered(page);
    await goInside(page, `/p/${id}`);
    await expect.poll(() => held.length).toBe(1);
    // the post is here, and nothing but its comments is on the way
    await expect.poll(() => requests.size).toBe(1);
    const server = await sleepingServer(page);

    await page.clock.fastForward(5 * seconds);
    await expect(section(page).getByText(wakingText)).toBeVisible();

    await server.wake();
    await held[0]!.continue();
    await expect(none(page)).toBeVisible();
  });

  test('[006-AC12] the next part comes by itself; when it fails, what is shown stays', async ({ page }) => {
    const { id } = await publish(page.request);
    const server = await fakeComments(page, 45);
    await page.goto(`/p/${id}`);
    await expect(comments(page)).toHaveCount(20);

    server.fails = true;
    await comments(page).last().scrollIntoViewIfNeeded();
    await expect(section(page).getByText(loadError)).toBeVisible();
    await expect(comments(page)).toHaveCount(20);

    server.fails = false;
    await tryAgain(page).click();
    await expect(comments(page)).toHaveCount(40);
    await comments(page).last().scrollIntoViewIfNeeded();
    await expect(comments(page)).toHaveCount(45);
    expect(server.asked).toEqual(['', '20', '20', '40']);
    // the text goes on after the name in one line (023-AC9)
    const texts = await comments(page).allInnerTexts();
    expect(texts.map((text) => /comment \d+/.exec(text)?.[0])).toEqual(Array.from({ length: 45 }, (_, i) => `comment ${i + 1}`));
  });

  test('[006-AC11] HTML, scripts and links are plain text', async ({ page }) => {
    const { id } = await publish(page.request);
    const texts = ['<script>window.hacked = true</script>', '<img src=x onerror="window.hacked = true">', 'javascript:window.hacked=true'];
    for (const text of texts) await addComment(page.request, id, text);

    await page.goto(`/p/${id}`);

    for (const text of texts) await expect(section(page).getByText(text, { exact: true })).toBeVisible();
    await expect(comments(page).locator('.whitespace-pre-wrap')).toHaveCount(texts.length);
    await expect(comments(page).locator('.whitespace-pre-wrap *')).toHaveCount(0);
    expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
  });
});

test.describe('writing', () => {
  test('[006-AC7] a new comment stands first, the numbers grow, the field is empty; others see it', async ({ page, playwright }) => {
    const other = await otherPerson(playwright);
    const { id } = await publish(other.request);
    await addComment(other.request, id, 'from the author');
    await page.goto(`/p/${id}`);
    await expect(comments(page)).toHaveCount(1);

    await field(page).fill('  what a colour\nreally ');
    await send(page).click();

    await expect(comments(page)).toHaveCount(2);
    await expect(comments(page).first().getByText('what a colour\nreally')).toBeVisible();
    await expect(field(page)).toHaveValue('');
    await expect(field(page)).toBeFocused();
    await expect(section(page)).toHaveAccessibleName('Comments: 2');
    await expect(commentsButton(page, 2)).toBeVisible();
    expect(await savedComments(other.request, id)).toEqual(['what a colour\nreally', 'from the author']);
  });

  test('[006-AC7] a comment sent while the list could not be loaded is seen too', async ({ page }) => {
    const { id } = await publish(page.request);
    let fails = true;
    await page.route(listAddress, (route) => (fails && route.request().method() === 'GET' ? serverError(route) : route.fallback()));
    await page.goto(`/p/${id}`);
    await expect(section(page).getByText(loadError)).toBeVisible();
    fails = false;

    await field(page).fill('hello');
    await send(page).click();

    await expect(comments(page)).toHaveCount(1);
    await expect(section(page)).toHaveAccessibleName('Comments: 1');
  });

  test('[006-AC7] a comment sent while the next part is on its way is counted once', async ({ page }) => {
    const { id } = await publish(page.request);
    const server = await fakeComments(page, 45);
    const held: Route[] = [];
    await page.route(listAddress, (route) => {
      if (route.request().method() === 'POST') return route.fulfill({ status: 201, json: server.add('hello') });
      if (server.asked.length === 1) return void held.push(route);
      return route.fallback();
    });
    await page.goto(`/p/${id}`);
    await comments(page).last().scrollIntoViewIfNeeded();
    await expect.poll(() => held.length).toBe(1);

    await field(page).fill('hello');
    await send(page).click();
    await expect(comments(page)).toHaveCount(21);
    // the server counts only now, when it already has the new comment
    await held[0]!.fallback();

    await expect(comments(page)).toHaveCount(41);
    await expect(section(page)).toHaveAccessibleName('Comments: 46');
    await expect(comments(page).filter({ hasText: 'hello' })).toHaveCount(1);
  });

  test('[006-AC8] an empty one is not sent, one that is too long is not sent and not cut', async ({ page }) => {
    const { id } = await publish(page.request);
    const sent = countSent(page);
    await page.goto(`/p/${id}`);
    await expect(send(page)).toBeDisabled();
    await field(page).fill(' \n ');
    await expect(send(page)).toBeDisabled();

    await field(page).fill('🙂'.repeat(2201));
    await expect(section(page).getByText('No more than 2,200 characters', { exact: true })).toBeVisible();
    await expect(field(page)).toHaveValue('🙂'.repeat(2201));
    await expect(send(page)).toBeDisabled();
    expect(sent).toEqual([]);

    await field(page).fill(` ${'🙂'.repeat(2200)} `);
    await expect(section(page).getByText('No more than 2,200 characters')).toHaveCount(0);
    await send(page).click();
    await expect(comments(page)).toHaveCount(1);
    expect(await savedComments(page.request, id)).toEqual(['🙂'.repeat(2200)]);
  });

  test('[006-AC9] a failure and no internet: the text stays and is not sent later by itself', async ({ page, context }) => {
    const { id } = await publish(page.request);
    await page.goto(`/p/${id}`);
    await expect(none(page)).toBeVisible();
    await page.route(listAddress, serverError);
    await field(page).fill('hello');
    await send(page).click();
    await expect(alert(page)).toHaveText(sendFailed);
    await expect(field(page)).toHaveValue('hello');

    await page.unroute(listAddress, serverError);
    await context.setOffline(true);
    await send(page).click();
    await expect(alert(page)).toHaveText(connectionLost);
    await expect(field(page)).toHaveValue('hello');
    await context.setOffline(false);
    await page.waitForTimeout(500);
    expect(await savedComments(page.request, id)).toEqual([]);

    await send(page).click();
    await expect(comments(page)).toHaveCount(1);
    await expect(alert(page)).toHaveCount(0);
  });

  test('[006-AC9] a lost answer: the same text again gives one comment', async ({ page }) => {
    const { id } = await publish(page.request);
    let lost = false;
    await page.route(listAddress, async (route) => {
      if (lost || route.request().method() !== 'POST') return route.fallback();
      lost = true;
      await route.fetch();
      await route.abort('connectionreset');
    });
    await page.goto(`/p/${id}`);
    await expect(none(page)).toBeVisible();
    await field(page).fill('hello');
    await send(page).click();
    await expect(alert(page)).toHaveText(sendFailed);

    await send(page).click();

    await expect(comments(page)).toHaveCount(1);
    await expect(section(page)).toHaveAccessibleName('Comments: 1');
    expect(await savedComments(page.request, id)).toEqual(['hello']);

    // sent on purpose, the same words are another comment
    await field(page).fill('hello');
    await send(page).click();
    await expect(comments(page)).toHaveCount(2);
  });

  test('[006-AC10] it waits for a sleeping server and is sent once', async ({ page }) => {
    const { id } = await publish(page.request);
    await page.clock.install();
    await page.goto(`/p/${id}`);
    await expect(none(page)).toBeVisible();
    await field(page).fill('hello');
    // the page has been open so long that the server fell asleep
    const server = await sleepingServer(page);
    await page.clock.fastForward(16 * 60 * seconds);
    const sent = () => server.requests.filter((request) => request.startsWith('POST')).length;
    await send(page).click();
    await expect.poll(() => server.count('GET /api/health')).toBe(1);
    await expect(send(page)).toBeDisabled();
    await page.clock.fastForward(5 * seconds);
    await expect(section(page).getByText(wakingText)).toBeVisible();
    expect(sent()).toBe(0);

    await server.wake();

    await expect(comments(page)).toHaveCount(1);
    expect(sent()).toBe(1);
    expect(await savedComments(page.request, id)).toEqual(['hello']);
  });

  test('[006-AC20] the 21st in a minute is refused with a message', async ({ page }) => {
    const { id } = await publish(page.request);
    for (let i = 0; i < 20; i++) await addComment(page.request, id, `comment ${i}`);
    await page.goto(`/p/${id}`);
    await field(page).fill('one more');
    await send(page).click();

    await expect(alert(page)).toHaveText(tooMany);
    await expect(field(page)).toHaveValue('one more');
    expect(await savedComments(page.request, id)).not.toContain('one more');
  });
});

test.describe('deleting', () => {
  test("[006-AC15] one deletes one's own comment after a question; foreign ones have no button", async ({ page, playwright }) => {
    const other = await otherPerson(playwright);
    const { id } = await publish(other.request);
    await addComment(other.request, id, 'foreign');
    await addComment(page.request, id, 'mine');
    await page.goto(`/p/${id}`);
    await expect(comments(page)).toHaveCount(2);
    await expect(comments(page).filter({ hasText: 'foreign' }).getByRole('button', { name: 'Delete comment' })).toHaveCount(0);

    await askToDelete(page, 'mine');
    await inQuestion(page, 'Cancel').click();
    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(comments(page)).toHaveCount(2);

    await askToDelete(page, 'mine');
    await inQuestion(page, 'Delete').click();

    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(comments(page)).toHaveCount(1);
    await expect(section(page)).toHaveAccessibleName('Comments: 1');
    await expect(section(page)).toBeFocused();
    await expect(commentsButton(page, 1)).toBeVisible();
    expect(await savedComments(other.request, id)).toEqual(['foreign']);
  });

  test('[006-AC15] one deleted while the next part is on its way is counted once', async ({ page }) => {
    const { id } = await publish(page.request);
    const server = await fakeComments(page, 45);
    const held: Route[] = [];
    await page.route(listAddress, (route) => (server.asked.length === 1 ? void held.push(route) : route.fallback()));
    await page.route('**/api/posts/*/comments/*', (route) => {
      server.count -= 1;
      return route.fulfill({ status: 204 });
    });
    await page.goto(`/p/${id}`);
    await comments(page).last().scrollIntoViewIfNeeded();
    await expect.poll(() => held.length).toBe(1);

    await comments(page).last().getByRole('button', { name: 'Delete comment' }).click();
    await inQuestion(page, 'Delete').click();
    await expect(comments(page)).toHaveCount(19);
    await held[0]!.fallback();

    await expect(comments(page)).toHaveCount(39);
    await expect(section(page)).toHaveAccessibleName('Comments: 44');
  });

  test('[006-AC15] the author of the post deletes a foreign comment', async ({ page, playwright }) => {
    const { id } = await publish(page.request);
    const other = await otherPerson(playwright);
    await addComment(other.request, id, 'foreign');
    await page.goto(`/p/${id}`);

    await askToDelete(page, 'foreign');
    await inQuestion(page, 'Delete').click();

    await expect(none(page)).toBeVisible();
    expect(await savedComments(other.request, id)).toEqual([]);
  });

  test('[006-AC17] a deletion that failed says so, one already deleted disappears', async ({ page }) => {
    const { id } = await publish(page.request);
    const comment = await addComment(page.request, id, 'mine');
    await page.goto(`/p/${id}`);
    await page.route('**/api/posts/*/comments/*', serverError);
    await askToDelete(page, 'mine');
    await inQuestion(page, 'Delete').click();
    await expect(deleteQuestion(page).getByRole('alert')).toHaveText("Couldn't delete. Try again.");
    await inQuestion(page, 'Cancel').click();
    await expect(comments(page)).toHaveCount(1);

    await page.unroute('**/api/posts/*/comments/*', serverError);
    expect((await page.request.delete(`${webUrl}/api/posts/${id}/comments/${comment.id}`)).status()).toBe(204);
    await askToDelete(page, 'mine');
    await inQuestion(page, 'Delete').click();
    await expect(deleteQuestion(page)).toHaveCount(0);
    await expect(none(page)).toBeVisible();
  });
});

// the comments that the page has tried to send
function countSent(page: Page) {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/comments')) sent.push(request.url());
  });
  return sent;
}
