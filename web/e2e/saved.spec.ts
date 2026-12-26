import type { Route } from '@playwright/test';
import { photos } from './discovery';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { sendFailed, serverError } from './panels';
import { onlyPostsOf, publish } from './posts';
import { main, otherPerson } from './reactions';
import { fakeReels, madeUpReel, publishReel, shownReel } from './reels';

const address = '**/api/posts/*/save';
const save = (page: Page) => main(page).getByRole('button', { name: 'Save', exact: true });
const unsave = (page: Page) => main(page).getByRole('button', { name: 'Remove from saved', exact: true });
const tab = (page: Page) => main(page).getByRole('link', { name: 'Saved', exact: true });

test('[032-AC14] a post is saved at once, in the feed and in its window alike, and taken back', async ({ page, playwright }) => {
  const author = await otherPerson(playwright);
  const { id } = await publish(author.request);
  await page.request.put(`${webUrl}/api/profiles/${author.username}/follow`);
  await onlyPostsOf(page, author.username);
  const held: Route[] = [];
  let holds = true;
  await page.route(address, (route) => (holds ? void held.push(route) : route.continue()));
  await page.goto('/');

  await save(page).click();
  // before the server has answered
  await expect(unsave(page)).toBeVisible();
  await expect.poll(() => held.length).toBe(1);
  holds = false;
  await held[0]!.continue();
  const saved = async () => (await (await page.request.get(`${webUrl}/api/posts/${id}`)).json()).saved as boolean;
  await expect.poll(saved).toBe(true);

  await main(page).getByRole('link', { name: 'Comments: 0', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${id}`));
  await unsave(page).click();
  await expect(save(page)).toBeVisible();
  await expect.poll(saved).toBe(false);
  await page.goBack();
  await expect(save(page)).toBeVisible();
});

test('[032-AC14] a Reel is saved in its section', async ({ page }) => {
  await fakeReels(page, [madeUpReel(1)]);
  await page.route(address, (route) => route.fulfill({ json: { saved: true } }));
  await page.goto('/reels');

  await shownReel(page).getByRole('button', { name: 'Save', exact: true }).click();

  await expect(shownReel(page).getByRole('button', { name: 'Remove from saved', exact: true })).toBeVisible();
});

test('[032-AC15] what could not be saved goes back and says so', async ({ page, playwright }) => {
  const { id } = await publish((await otherPerson(playwright)).request);
  await page.route(address, serverError);
  await page.goto(`/p/${id}`);

  await save(page).click();
  await expect(main(page).getByRole('alert')).toHaveText(sendFailed);
  await expect(save(page)).toBeVisible();

  await page.unroute(address, serverError);
  await save(page).click();
  await expect(unsave(page)).toBeVisible();
  await expect(main(page).getByRole('alert')).toHaveCount(0);
});

test('[032-AC16] my tab shows what I saved, the last first; taken back above it, a post leaves it', async ({ page, account, playwright }) => {
  const author = await otherPerson(playwright);
  const [first, second] = [await publish(author.request), await publish(author.request)];
  for (const { id } of [second, first]) await page.request.put(`${webUrl}/api/posts/${id}/save`);
  await page.goto('/profile');

  await tab(page).click();
  await expect(page).toHaveURL(`/${account!.username}/saved`);
  await expect(tab(page)).toHaveAttribute('aria-current', 'page');
  await expect(photos(page)).toHaveCount(2);
  await expect(photos(page).first()).toHaveAttribute('href', `/p/${first.id}`);

  await photos(page).first().click();
  await unsave(page).click();
  await expect(save(page)).toBeVisible();
  await page.goBack();
  await expect(photos(page)).toHaveCount(1);
  await expect(photos(page).first()).toHaveAttribute('href', `/p/${second.id}`);
});

test('[032-AC16] photos and Reels stand in the tab together, and each opens', async ({ page, account, playwright }) => {
  const author = await otherPerson(playwright);
  const post = await publish(author.request);
  const reel = await publishReel(author.request);
  for (const { id } of [post, reel]) await page.request.put(`${webUrl}/api/posts/${id}/save`);
  const address = `/${account!.username}/saved`;
  await page.goto(address);

  await expect(photos(page)).toHaveCount(2);
  await expect(photos(page).first().getByRole('img')).toHaveAccessibleName(`Video by ${author.username}`);
  await photos(page).first().click();
  await expect(page).toHaveURL(`/p/${reel.id}`);
  await expect(main(page).last().locator('video')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(address);

  await photos(page).last().click();
  await expect(page).toHaveURL(`/p/${post.id}`);
  await expect(main(page).last().getByRole('img', { name: `Photo 1 of 1 by ${author.username}` })).toBeVisible();
});

test('[032-AC16] an empty tab says what it is for, in both languages', async ({ page, account }) => {
  for (const [locale, text] of [
    ['en', 'Save posts to come back to them. Only you can see this list.'],
    ['ru', 'Сохраняйте публикации, чтобы вернуться к ним. Список видите только вы.'],
  ] as const) {
    await prefer(page.request, { locale });
    await page.goto(`/${account!.username}/saved`);
    await expect(main(page).getByText(text, { exact: true })).toBeVisible();
  }
});

test('[032-AC17] another profile has no such tab, and its address shows the posts', async ({ page, playwright }) => {
  const person = await otherPerson(playwright);
  const own = await publish(person.request);
  const { id } = await publish((await otherPerson(playwright)).request);
  await person.request.put(`${webUrl}/api/posts/${id}/save`);

  await page.goto(`/${person.username}/saved`);

  await expect(photos(page)).toHaveCount(1);
  await expect(photos(page)).toHaveAttribute('href', `/p/${own.id}`);
  await expect(main(page).getByRole('link', { name: 'Posts', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(tab(page)).toHaveCount(0);
});
