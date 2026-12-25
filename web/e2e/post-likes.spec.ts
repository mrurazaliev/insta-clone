import type { Route } from '@playwright/test';
import { expect, test, webUrl } from './fixtures';
import { connectionLost, sendFailed, serverError, tooMany } from './panels';
import { onlyPostsOf, publish } from './posts';
import { commentsButton, commentsLink, field, addComment, like, likes, main, otherPerson, savedPost, section, unlike } from './reactions';

const likeAddress = '**/api/posts/*/like';

test('[006-AC1] a like is set and taken back at once and stays after a reload', async ({ page, playwright }) => {
  const other = await otherPerson(playwright);
  const { id } = await publish(other.request);
  await other.request.put(`${webUrl}/api/posts/${id}/like`);
  const held: Route[] = [];
  let holds = true;
  await page.route(likeAddress, (route) => (holds ? void held.push(route) : route.continue()));
  await page.goto(`/p/${id}`);
  await expect(likes(page, 1)).toBeVisible();

  await like(page).click();
  // before the server has answered
  await expect(unlike(page)).toBeVisible();
  await expect(likes(page, 2)).toBeVisible();
  await expect.poll(() => held.length).toBe(1);
  holds = false;
  await held[0]!.continue();
  await expect.poll(async () => (await savedPost(page.request, id)).liked).toBe(true);

  await page.reload();
  await expect(unlike(page)).toBeVisible();
  await expect(likes(page, 2)).toBeVisible();

  await unlike(page).click();
  await expect(like(page)).toBeVisible();
  await expect(likes(page, 1)).toBeVisible();
  await expect.poll(async () => (await savedPost(page.request, id)).liked).toBe(false);
  await page.reload();
  await expect(like(page)).toBeVisible();
  await expect(likes(page, 1)).toBeVisible();
});

test("[006-AC1] one's own post can be liked, in the feed too", async ({ page, account }) => {
  const { id } = await publish(page.request);
  await onlyPostsOf(page, account!.username);
  await page.goto('/');

  await like(page).click();

  await expect(likes(page, 1)).toBeVisible();
  await expect.poll(async () => (await savedPost(page.request, id)).likes).toBe(1);
});

test('[006-AC4] pressed several times, the last choice wins and requests go one after another', async ({ page }) => {
  const { id } = await publish(page.request);
  const held: Route[] = [];
  await page.route(likeAddress, (route) => void held.push(route));
  await page.goto(`/p/${id}`);

  await like(page).click();
  await unlike(page).click();
  await like(page).click();
  await unlike(page).click();
  await expect(like(page)).toBeVisible();
  await expect.poll(() => held.length).toBe(1);
  await held[0]!.continue();
  await expect.poll(() => held.length).toBe(2);
  await held[1]!.continue();

  await expect.poll(async () => (await savedPost(page.request, id)).likes).toBe(0);
  await expect(likes(page, 0)).toBeVisible();
  expect(held.map((route) => route.request().method())).toEqual(['PUT', 'DELETE']);
});

test('[006-AC4] when it fails, the heart and the number return, and it can be pressed again', async ({ page, context }) => {
  const { id } = await publish(page.request);
  await page.route(likeAddress, serverError);
  await page.goto(`/p/${id}`);
  const alert = main(page).getByRole('alert');

  await like(page).click();
  await expect(alert).toHaveText(sendFailed);
  await expect(like(page)).toBeVisible();
  await expect(likes(page, 0)).toBeVisible();

  await page.unroute(likeAddress, serverError);
  await context.setOffline(true);
  await like(page).click();
  await expect(alert).toHaveText(connectionLost);
  await expect(likes(page, 0)).toBeVisible();
  await context.setOffline(false);
  await page.waitForTimeout(500);
  expect((await savedPost(page.request, id)).likes).toBe(0);

  await like(page).click();
  await expect(likes(page, 1)).toBeVisible();
  await expect(alert).toHaveCount(0);

  // taking it back can fail too
  await page.route(likeAddress, serverError);
  await unlike(page).click();
  await expect(alert).toHaveText(sendFailed);
  await expect(unlike(page)).toBeVisible();
  await expect(likes(page, 1)).toBeVisible();
});

test('[006-AC5] [006-AC14] the feed and the page of a post show the same, and the number opens the comments', async ({ page, account }) => {
  const { id } = await publish(page.request);
  for (let i = 0; i < 12; i++) await addComment(page.request, id, `comment ${i}`);
  await onlyPostsOf(page, account!.username);
  await page.goto('/');
  await expect(like(page)).toBeVisible();
  // from now on the server says nothing new about the feed: only this tab knows what has changed
  let asked = 0;
  await page.route('**/api/feed*', () => void (asked += 1));
  await like(page).click();
  await expect(likes(page, 1)).toBeVisible();

  await commentsLink(page, 12).click();

  await expect(page).toHaveURL(`/p/${id}#comments`);
  await expect(section(page)).toBeInViewport();
  // the cursor is in the field (023-AC11)
  await expect(field(page)).toBeFocused();
  await expect.poll(async () => (await section(page).boundingBox())!.y).toBeLessThan(200);
  await expect(unlike(page)).toBeVisible();
  await unlike(page).click();
  await expect(likes(page, 0)).toBeVisible();
  await section(page).getByRole('textbox').fill('one more');
  await section(page).getByRole('button', { name: 'Post', exact: true }).click();
  await expect(commentsButton(page, 13)).toBeVisible();

  expect(asked).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(like(page)).toBeVisible();
  await expect(likes(page, 0)).toBeVisible();
  await expect(commentsLink(page, 13)).toBeVisible();
});

test('[006-AC20] the 61st press in a minute is refused with a message', async ({ page }) => {
  const { id } = await publish(page.request);
  const address = `${webUrl}/api/posts/${id}/like`;
  await page.goto(`/p/${id}`);
  await expect(like(page)).toBeVisible();
  for (let i = 0; i < 30; i++) {
    expect((await page.request.put(address)).status()).toBe(200);
    expect((await page.request.delete(address)).status()).toBe(200);
  }

  await like(page).click();

  await expect(main(page).getByRole('alert')).toHaveText(tooMany);
  await expect(like(page)).toBeVisible();
  await expect(likes(page, 0)).toBeVisible();
});

test('[006-AC18] a post that was deleted meanwhile: it is said, and the heart returns', async ({ page, playwright }) => {
  const other = await otherPerson(playwright);
  const { id } = await publish(other.request);
  await page.goto(`/p/${id}`);
  await expect(like(page)).toBeVisible();
  await other.request.delete(`${webUrl}/api/posts/${id}`);

  await like(page).click();

  await expect(main(page).getByRole('alert')).toHaveText('Post unavailable');
  await expect(like(page)).toBeVisible();
});
