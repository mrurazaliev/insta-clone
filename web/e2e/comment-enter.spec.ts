import type { Route } from '@playwright/test';
import { expect, test } from './fixtures';
import * as story from './panels';
import { publish } from './posts';
import { addComment, comments, fakeComments, field, none, otherPerson, savedComments, send } from './reactions';
import { publishStory } from './stories';

const createAddress = '**/api/posts/*/comments';

test('[023-AC13] Enter publishes a comment once, Shift+Enter starts a new line', async ({ page }) => {
  const { id } = await publish(page.request);
  await page.goto(`/p/${id}`);
  await field(page).fill('one');
  await field(page).press('Shift+Enter');
  await field(page).pressSequentially('two');
  expect(await savedComments(page.request, id)).toEqual([]);

  await field(page).press('Enter');

  await expect(comments(page)).toHaveCount(1);
  await expect(field(page)).toHaveValue('');
  await expect(field(page)).toBeFocused();
  expect(await savedComments(page.request, id)).toEqual(['one\ntwo']);
});

test('[023-AC14] Enter sends nothing that the button would not send, and adds no line', async ({ page }) => {
  const { id } = await publish(page.request);
  await page.goto(`/p/${id}`);
  await expect(none(page)).toBeVisible();
  const held: Route[] = [];
  await page.route(createAddress, (route) => (route.request().method() === 'POST' ? void held.push(route) : route.fallback()));

  for (const text of ['', '   ', 'a'.repeat(2201)]) {
    await field(page).fill(text);
    await expect(send(page)).toBeDisabled();
    await field(page).press('Enter');
    await expect(field(page)).toHaveValue(text);
  }
  expect(held).toHaveLength(0);

  await field(page).fill('hello');
  await field(page).press('Enter');
  await expect.poll(() => held.length).toBe(1);
  await field(page).press('Enter');
  await expect(field(page)).toHaveValue('hello');
  await held[0]!.continue();
  await expect(comments(page)).toHaveCount(1);
  expect(held).toHaveLength(1);
});

test('[023-AC15] Enter that ends a word of an input method sends nothing', async ({ page }) => {
  const { id } = await publish(page.request);
  await page.goto(`/p/${id}`);
  await field(page).fill('にほん');

  // Playwright cannot type with an input method, so the browser's own event is made here
  await field(page).evaluate((element) =>
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })),
  );
  await page.waitForTimeout(300);
  expect(await savedComments(page.request, id)).toEqual([]);

  await field(page).press('Enter');
  await expect(comments(page)).toHaveCount(1);
});

test('[023-AC9] the name and the text are in one line, the age is below; the bin is for those who may delete', async ({ page, playwright, account }) => {
  const other = await otherPerson(playwright);
  const { id } = await publish(other.request);
  await addComment(other.request, id, 'foreign');
  await addComment(page.request, id, 'mine');
  await page.goto(`/p/${id}`);

  const mine = comments(page).filter({ hasText: 'mine' });
  const [name, text, age] = await Promise.all([
    mine.getByRole('link', { name: account!.username }).boundingBox(),
    mine.getByText('mine', { exact: true }).boundingBox(),
    mine.getByRole('time').boundingBox(),
  ]);
  expect(Math.abs(name!.y - text!.y)).toBeLessThan(3);
  expect(text!.x).toBeGreaterThan(name!.x + name!.width - 1);
  expect(age!.y).toBeGreaterThanOrEqual(text!.y + text!.height - 1);

  await expect(mine.getByRole('button', { name: 'Delete comment' })).toBeVisible();
  await expect(comments(page).filter({ hasText: 'foreign' }).getByRole('button', { name: 'Delete comment' })).toHaveCount(0);
});

test('[023-AC12] a new comment is first and in sight, however far the list was scrolled', async ({ page }) => {
  const { id } = await publish(page.request);
  const server = await fakeComments(page, 40);
  await page.route(createAddress, async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fulfill({ status: 201, json: server.add(route.request().postDataJSON().text) });
  });
  await page.goto(`/p/${id}`);
  await expect(comments(page)).toHaveCount(20);
  await field(page).fill('the new one');
  await comments(page).last().scrollIntoViewIfNeeded();
  await expect(comments(page).first()).not.toBeInViewport();

  await field(page).evaluate((element: HTMLElement) => element.focus({ preventScroll: true }));
  await page.keyboard.press('Enter');

  await expect(comments(page).first()).toContainText('the new one');
  await expect(comments(page).first()).toBeInViewport();
});

test('[023-AC16] in the comments of a Story Enter does the same', async ({ page, account }) => {
  const { id } = await publishStory(page.request);
  await story.openStill(page, account!.username);
  await story.openComments(page);
  const input = story.field(page);
  let sent = 0;
  page.on('request', (request) => void (request.method() === 'POST' && request.url().endsWith('/comments') && (sent += 1)));

  for (const text of ['   ', 'a'.repeat(2201)]) {
    await input.fill(text);
    await input.press('Enter');
    await expect(input).toHaveValue(text);
  }
  await input.fill('にほん');
  await input.evaluate((element) =>
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })),
  );
  await page.waitForTimeout(300);
  expect(sent).toBe(0);

  await input.fill('one');
  await input.press('Shift+Enter');
  await input.pressSequentially('two');
  await input.press('Enter');
  await expect(story.comments(page)).toHaveCount(1);
  await expect(input).toHaveValue('');
  expect(sent).toBe(1);
  expect(await story.savedComments(page.request, id)).toEqual(['one\ntwo']);
});
