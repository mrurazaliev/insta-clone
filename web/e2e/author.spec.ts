import { createAccount, expect, test, visitorAddress, webUrl, type Page } from './fixtures';
import { png } from './pictures';
import { publish } from './posts';
import { editProfile } from './settings';

const content = (page: Page) => page.getByRole('main');
const posts = (page: Page) => content(page).getByRole('article');
const button = (page: Page, name: string) => content(page).getByRole('button', { name, exact: true });

test('[004-AC27] the author opens the profile from the feed and from the page of a post', async ({ page, account }) => {
  const { id } = await publish(page.request);

  for (const path of ['/', `/p/${id}`]) {
    await page.goto(path);
    // my own post is the first one on Home
    await posts(page).first().getByRole('link', { name: account!.username, exact: true }).click();

    await expect(page).toHaveURL(`/${account!.username}`);
    await expect(editProfile(page)).toBeVisible();
  }
});

test('[004-AC24] [004-AC26] following brings the posts of a person to the top of Home, unfollowing takes them away', async ({ page, playwright, account }) => {
  // an account of its own with one post
  const person = async () => {
    const request = await playwright.request.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
    const { username } = await createAccount(request);
    await publish(request);
    return username;
  };
  await publish(page.request);
  const followed = await person();
  // newer than both, but of somebody I do not follow
  await person();
  const home = () => page.getByRole('navigation').getByRole('link', { name: 'Home' }).first().click();
  const authors = () => posts(page).getByRole('heading').allInnerTexts();

  await page.goto('/');
  await expect.poll(async () => (await authors())[0]).toBe(account!.username);
  expect((await authors())[1]).not.toBe(followed);

  await page.goto(`/${followed}`);
  await button(page, 'Follow').click();
  await expect(button(page, 'Unfollow')).toBeVisible();
  await home();
  await expect.poll(async () => (await authors()).slice(0, 2)).toEqual([followed, account!.username]);

  await posts(page).first().getByRole('link', { name: followed, exact: true }).click();
  await button(page, 'Unfollow').click();
  await expect(button(page, 'Follow')).toBeVisible();
  await home();
  await expect.poll(async () => (await authors())[0]).toBe(account!.username);
});

test('[004-AC19] the avatar of the author stands next to the name in the feed and on the page of a post', async ({ page }) => {
  await page.request.put(`${webUrl}/api/avatar`, { data: png(300, 300), headers: { 'Content-Type': 'image/png' } });
  const { id } = await publish(page.request);

  for (const path of ['/', `/p/${id}`]) {
    await page.goto(path);
    const avatar = posts(page).first().getByRole('heading').locator('img');
    await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => img.naturalWidth).catch(() => 0)).toBeGreaterThan(0);
  }
});
