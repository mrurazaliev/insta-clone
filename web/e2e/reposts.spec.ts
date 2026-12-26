import type { Route } from '@playwright/test';
import { expect, test, webUrl } from './fixtures';
import { connectionLost, sendFailed, serverError, tooMany } from './panels';
import { onlyPostsOf, publish } from './posts';
import { like, likes, main, otherPerson } from './reactions';
import { fakeReels, madeUpReel, shownReel } from './reels';
import { makeRepost, repost, reposts, savedPost, undo } from './reposts';

const address = '**/api/posts/*/repost';

test('[014-AC1] a repost is made and taken back at once and stays after a reload', async ({ page, playwright }) => {
  const author = await otherPerson(playwright);
  const another = await otherPerson(playwright);
  const { id } = await publish(author.request);
  await makeRepost(another.request, id);
  const held: Route[] = [];
  let holds = true;
  await page.route(address, (route) => (holds ? void held.push(route) : route.continue()));
  await page.goto(`/p/${id}`);
  await expect(reposts(page, 1)).toBeAttached();

  await repost(page).click();
  // before the server has answered
  await expect(undo(page)).toBeVisible();
  await expect(reposts(page, 2)).toBeAttached();
  await expect.poll(() => held.length).toBe(1);
  holds = false;
  await held[0]!.continue();
  await expect.poll(async () => (await savedPost(page.request, id)).reposted).toBe(true);

  await page.reload();
  await expect(undo(page)).toBeVisible();
  await expect(reposts(page, 2)).toBeAttached();

  await undo(page).click();
  await expect(repost(page)).toBeVisible();
  await expect(reposts(page, 1)).toBeAttached();
  await expect.poll(async () => (await savedPost(page.request, id)).reposted).toBe(false);
  await page.reload();
  await expect(repost(page)).toBeVisible();
  await expect(reposts(page, 1)).toBeAttached();
});

test('[014-AC1] the feed and the open publication show the same', async ({ page, playwright }) => {
  const author = await otherPerson(playwright);
  const { id } = await publish(author.request);
  await page.request.put(`${webUrl}/api/profiles/${author.username}/follow`);
  await onlyPostsOf(page, author.username);
  await page.goto('/');

  await repost(page).click();
  await expect(reposts(page, 1)).toBeAttached();
  await main(page).getByRole('link', { name: 'Comments: 0', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${id}`));
  const opened = page.getByRole('dialog', { name: 'Post', exact: true });
  await opened.getByRole('button', { name: 'Undo repost', exact: true }).click();
  await expect(opened.getByRole('button', { name: 'Repost', exact: true })).toBeVisible();

  await page.goBack();
  await expect(opened).toHaveCount(0);
  await expect(repost(page)).toBeVisible();
  await expect(reposts(page, 0)).toBeAttached();
});

test('[014-AC1] a Reel is reposted in its section', async ({ page }) => {
  await fakeReels(page, [madeUpReel(1)]);
  await page.route(address, (route) => route.fulfill({ json: { reposts: 8, reposted: true } }));
  await page.goto('/reels');

  await shownReel(page).getByRole('button', { name: 'Repost', exact: true }).click();

  await expect(shownReel(page).getByRole('button', { name: 'Undo repost', exact: true })).toBeVisible();
  await expect(shownReel(page).getByText('Reposts: 8', { exact: true })).toBeAttached();
});

test("[014-AC3] one's own publication shows the number without a button", async ({ page, playwright }) => {
  const { id } = await publish(page.request);
  await makeRepost((await otherPerson(playwright)).request, id);
  await page.goto(`/p/${id}`);

  await expect(reposts(page, 1)).toBeAttached();
  await expect(repost(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('[014-AC4] pressed several times, the last choice wins and requests go one after another', async ({ page, playwright }) => {
  const { id } = await publish((await otherPerson(playwright)).request);
  const held: Route[] = [];
  await page.route(address, (route) => void held.push(route));
  await page.goto(`/p/${id}`);

  await repost(page).click();
  await undo(page).click();
  await repost(page).click();
  await undo(page).click();
  await expect(repost(page)).toBeVisible();
  await expect.poll(() => held.length).toBe(1);
  await held[0]!.continue();
  await expect.poll(() => held.length).toBe(2);
  await held[1]!.continue();

  await expect.poll(async () => (await savedPost(page.request, id)).reposts).toBe(0);
  await expect(reposts(page, 0)).toBeAttached();
  expect(held.map((route) => route.request().method())).toEqual(['PUT', 'DELETE']);
});

test('[014-AC4] a repost that failed goes back and says so, and can be pressed again', async ({ page, context, playwright }) => {
  const { id } = await publish((await otherPerson(playwright)).request);
  await page.route(address, serverError);
  await page.goto(`/p/${id}`);
  const alert = main(page).getByRole('alert');

  await repost(page).click();
  await expect(alert).toHaveText(sendFailed);
  await expect(repost(page)).toBeVisible();
  await expect(reposts(page, 0)).toBeAttached();

  await page.unroute(address, serverError);
  await context.setOffline(true);
  await repost(page).click();
  await expect(alert).toHaveText(connectionLost);
  await context.setOffline(false);

  await repost(page).click();
  await expect(reposts(page, 1)).toBeAttached();
  await expect(alert).toHaveCount(0);

  // taking it back can fail too
  await page.route(address, serverError);
  await undo(page).click();
  await expect(alert).toHaveText(sendFailed);
  await expect(undo(page)).toBeVisible();
  await expect(reposts(page, 1)).toBeAttached();
});

test('[014-AC4] a like and a repost of one publication do not disturb each other', async ({ page, playwright }) => {
  const { id } = await publish((await otherPerson(playwright)).request);
  const held: Route[] = [];
  await page.route('**/api/posts/*/like', (route) => void held.push(route));
  await page.goto(`/p/${id}`);

  await like(page).click();
  await expect.poll(() => held.length).toBe(1);
  await repost(page).click();
  await expect.poll(async () => (await savedPost(page.request, id)).reposted).toBe(true);
  await held[0]!.continue();

  await expect(likes(page, 1)).toBeVisible();
  await expect(undo(page)).toBeVisible();
  await expect(reposts(page, 1)).toBeAttached();
});

test('[014-AC15] too many requests in a minute are explained', async ({ page, playwright }) => {
  const { id } = await publish((await otherPerson(playwright)).request);
  await page.route(address, (route) => route.fulfill({ status: 429, json: { code: 'too_many_requests' } }));
  await page.goto(`/p/${id}`);

  await repost(page).click();

  await expect(main(page).getByRole('alert')).toHaveText(tooMany);
  await expect(repost(page)).toBeVisible();
});
