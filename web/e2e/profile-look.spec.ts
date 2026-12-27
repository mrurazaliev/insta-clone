import type { Locator } from '@playwright/test';
import { lowContrast } from './contrast';
import { picture } from './create-window';
import { createAccount, expect, prefer, test, type Page } from './fixtures';
import { blue, png } from './pictures';
import { bars, chooseFile, hasRing, inStoryWindow, inViewer, newAuthor, openPhoto, openStoryWindow, publishStory, savedStories, storyWindow, viewer } from './stories';
import { editProfile } from './settings';

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => main(page).getByRole('button', { name, exact: true });
const link = (page: Page, name: string) => main(page).getByRole('link', { name, exact: true });
const ring = (page: Page, username: string) => button(page, `${username}'s stories`);
const box = async (place: Locator) => (await place.boundingBox())!;

const anna = { username: 'anna', name: 'Anna Petrova', bio: 'Hello', avatar: null, posts: 5, followers: 21, following: 1, followed: false, mine: false, hasStories: false };

// Answers for the profile of Anna as the server does. The test can change it.
async function fakeProfile(page: Page, changes: Partial<typeof anna> = {}) {
  const profile = { ...anna, ...changes };
  await page.route(`**/api/profiles/${profile.username}`, (route) => route.fulfill({ json: profile }));
  await page.route(`**/api/profiles/${profile.username}/posts*`, (route) => route.fulfill({ json: { posts: [], next: null } }));
  return profile;
}

test('[026-AC1] the name stands right under the username; without a name there is no empty place', async ({ page }) => {
  const profile = await fakeProfile(page);
  await page.goto('/anna');
  const [username, name, numbers] = [main(page).getByRole('heading', { name: 'anna' }), main(page).getByText('Anna Petrova'), link(page, '21 followers')];
  const gap = async (upper: Locator, lower: Locator) => (await box(lower)).y - (await box(upper)).y - (await box(upper)).height;

  expect(await gap(username, name)).toBeGreaterThanOrEqual(0);
  expect(await gap(username, name)).toBeLessThan(8);
  const usual = await gap(name, numbers);

  profile.name = '';
  await page.reload();
  await expect(name).toHaveCount(0);
  expect(await gap(username, numbers)).toBeCloseTo(usual, 0);
});

test('[026-AC2] every number stands in one line with its word in the right form, in both languages', async ({ page }) => {
  const profile = await fakeProfile(page);
  const line = () => main(page).getByText(/^\d+ (posts?|публикац\S+)$/).locator('..').evaluate((element) => [...element.children].map((child) => child.textContent));

  for (const [locale, posts, followers, following, words] of [
    ['en', 5, 21, 1, ['5 posts', '21 followers', '1 following']],
    ['en', 1, 1, 2, ['1 post', '1 follower', '2 following']],
    ['ru', 5, 21, 1, ['5 публикаций', '21 подписчик', '1 подписка']],
    ['ru', 2, 3, 12, ['2 публикации', '3 подписчика', '12 подписок']],
  ] as const) {
    Object.assign(profile, { posts, followers, following });
    await prefer(page.request, { locale });
    await page.goto('/anna');
    await expect.poll(line).toEqual(words);
    // the number and its word are in one line, and so are all three; the links are higher for a finger (035)
    const heights = await Promise.all([main(page).getByText(words[0], { exact: true }), link(page, words[1]), link(page, words[2])].map(box));
    expect(new Set(heights.map(({ y, height }) => Math.round(y + height / 2))).size).toBe(1);
    expect(heights[0]!.height).toBeLessThan(30);
  }
  await expect(link(page, '3 подписчика')).toHaveAttribute('href', '/anna/followers');
  await expect(link(page, '12 подписок')).toHaveAttribute('href', '/anna/following');
});

test('[026-AC3] two wide buttons of one width under the header, in my own profile too', async ({ page, account }) => {
  await fakeProfile(page);
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/anna');
    const header = main(page).locator('header');
    const [follow, message] = [await box(button(page, 'Follow')), await box(link(page, 'Message'))];
    expect([follow.y, follow.width, follow.height]).toEqual([message.y, expect.closeTo(message.width, 0), message.height]);
    expect(follow.y).toBeGreaterThan((await box(header.getByText('Hello'))).y);
    const inner = (await box(header)).width - 32;
    expect(follow.width + message.width).toBeGreaterThan(inner - 16);

    await page.goto(`/${account!.username}`);
    // the archive beside it since 040
    const [edit, archive] = [await box(editProfile(page)), await box(link(page, 'View archive'))];
    expect([edit.y, edit.width, edit.height]).toEqual([archive.y, expect.closeTo(archive.width, 0), archive.height]);
    expect(edit.width + archive.width).toBeGreaterThan(inner - 16);
    await expect(link(page, 'Message')).toHaveCount(0);
  }
});

test('[026-AC4] the longest texts fit from 360 to 1920 px, readable in both themes', async ({ page }) => {
  await fakeProfile(page, { username: 'w'.repeat(30), name: 'W'.repeat(64), bio: 'w'.repeat(150), posts: 1234567, followers: 1234567, following: 1234567, hasStories: true });
  for (const theme of ['light', 'dark']) {
    await prefer(page.request, { theme, locale: 'ru' });
    for (const width of [360, 768, 1024, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${'w'.repeat(30)}`);
      const header = main(page).locator('header');
      await expect(header).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${width}`).toBe(true);
      const outside = await header.evaluate((element) => {
        const { left, right } = element.getBoundingClientRect();
        return [...element.querySelectorAll('*')].filter((child) => {
          const place = child.getBoundingClientRect();
          return place.left < left - 1 || place.right > right + 1 || child.scrollWidth > child.clientWidth + 1 && getComputedStyle(child).display !== 'inline';
        }).length;
      });
      expect(outside, `${width}`).toBe(0);
    }
    expect(await lowContrast(page)).toEqual([]);
  }
});

test('[026-AC5] [026-AC7] the ring opens the Stories of this person only; when all are seen, it is gone without a reload', async ({ page, playwright }) => {
  const boris = await newAuthor(playwright);
  await page.goto(`/${boris.username}`);
  await expect.poll(() => hasRing(ring(page, boris.username))).toBe(true);
  await page.evaluate(() => Object.assign(window, { isSamePage: true }));

  await ring(page, boris.username).click();
  await expect(openPhoto(page)).toBeVisible();
  expect(await bars(page)).toHaveLength(1);
  // nobody comes after the last one
  await inViewer(page, 'Next').click();
  await expect(viewer(page)).toHaveCount(0);

  await expect(ring(page, boris.username)).toHaveCount(0);
  await expect(page).toHaveURL(`/${boris.username}`);
  expect(await page.evaluate(() => 'isSamePage' in window)).toBe(true);
});

test('[026-AC5] [026-AC7] what is left keeps the ring; «Back» closes the viewer and stays in the profile', async ({ page, playwright }) => {
  const boris = await newAuthor(playwright, [[blue], [blue]]);
  await page.goto(`/${boris.username}`);
  await ring(page, boris.username).click();
  await expect(openPhoto(page)).toBeVisible();
  await inViewer(page, 'Pause').click();

  await page.goBack();

  await expect(viewer(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/${boris.username}`);
  await expect(ring(page, boris.username)).toBeFocused();
});

test('[026-AC5] [026-AC7] my own Stories open from my profile, and deleting the last one takes the ring away', async ({ page, account }) => {
  await publishStory(page.request);
  await page.goto('/profile');
  await ring(page, account!.username).click();
  await inViewer(page, 'Story options').click();
  await page.getByRole('menuitem').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();

  await expect(viewer(page)).toHaveCount(0);
  await expect(editProfile(page)).toBeVisible();
  await expect(ring(page, account!.username)).toHaveCount(0);
});

test('[026-AC6] without Stories the avatar is not a button', async ({ page, request }) => {
  const { username } = await createAccount(request);
  await page.goto(`/${username}`);
  await expect(button(page, 'Follow')).toBeVisible();
  await expect(ring(page, username)).toHaveCount(0);
  // nothing happens when it is pressed
  const { x, y } = await box(main(page).locator('header'));
  await page.mouse.click(x + 50, y + 60);
  await expect(viewer(page)).toHaveCount(0);
});

test('[026-AC9] a press on «@name» closes the viewer and opens the profile, «Back» leads to the page under the viewer', async ({ page, playwright, request }) => {
  const friend = await createAccount(request);
  const boris = await newAuthor(playwright, []);
  await publishStory(boris.request, { mentions: [{ username: friend.username, x: 80, y: 50 }] });
  await publishStory(boris.request);
  await page.goto(`/${boris.username}`);
  await ring(page, boris.username).click();

  await viewer(page).getByRole('link', { name: `@${friend.username}` }).click();

  await expect(viewer(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/${friend.username}`);
  await expect(main(page).getByRole('heading', { name: friend.username })).toBeVisible();
  // it did not turn over: the second one was not seen
  expect(await savedStories(page.request, boris.username)).toHaveLength(1);

  await page.goBack();
  await expect(page).toHaveURL(`/${boris.username}`);
  await expect(button(page, 'Follow')).toBeVisible();
  await expect(viewer(page)).toHaveCount(0);
});

test('[026-AC10] the sticker opens the profile from the keyboard, also in a viewer opened by a link', async ({ page, playwright, request }) => {
  const friend = await createAccount(request);
  const boris = await newAuthor(playwright, []);
  await publishStory(boris.request, { mentions: [{ username: friend.username, x: 50, y: 50 }] });
  await page.goto(`/stories/${boris.username}`);
  const sticker = viewer(page).getByRole('link', { name: `@${friend.username}` });
  await inViewer(page, 'Pause').click();

  await sticker.focus();
  await expect(sticker).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(`/${friend.username}`);
  await expect(viewer(page)).toHaveCount(0);
  await expect(main(page).getByRole('heading', { name: friend.username })).toBeVisible();
});

test('[026-AC10] in the window of a new Story a sticker is no link', async ({ page, request }) => {
  const friend = await createAccount(request);
  await openStoryWindow(page);
  await chooseFile(page, picture('red.png', png(90, 160)));
  await inStoryWindow(page, 'Mention').click();
  await storyWindow(page).getByRole('textbox', { name: 'Username' }).fill(friend.username);
  await storyWindow(page).getByRole('list', { name: 'Username' }).getByRole('button').first().click();
  await expect(storyWindow(page).getByRole('group', { name: `@${friend.username}` })).toBeVisible();
  await expect(storyWindow(page).getByRole('link')).toHaveCount(0);
});
