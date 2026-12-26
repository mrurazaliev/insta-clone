import { randomBytes } from 'node:crypto';
import { lowContrast } from './contrast';
import type { APIRequestContext } from '@playwright/test';
import { createAccount, expect, filesUrl, prefer, test, webUrl, type Page } from './fixtures';
import { png } from './pictures';
import { fakeFeed, madeUpPosts } from './posts';
import { fakeTray } from './stories';

const block = (page: Page) => page.getByRole('region', { name: /^(Recommended for you|Рекомендации для вас)$/ });
const people = (page: Page) => block(page).getByRole('listitem');
const button = (page: Page, name: string) => block(page).getByRole('button', { name, exact: true });
const posts = (page: Page) => page.getByRole('main').getByRole('article');
const wide = { width: 1280, height: 800 };
const narrow = { width: 1279, height: 800 };

type Person = { username: string; name: string; avatar: string | null };
// the longest names there can be
const longest = () => ({ username: `w${randomBytes(15).toString('hex')}`.slice(0, 30), name: 'Щ'.repeat(64), avatar: null });
const made = (count: number): Person[] =>
  Array.from({ length: count }, (_, i) => ({ username: `person${i + 1}`, name: `Name ${i + 1}`, avatar: null }));

async function fakeList(page: Page, list: Person[]) {
  const answer = { list, fails: false, asked: 0 };
  await page.route('**/api/recommendations', (route) => {
    answer.asked++;
    return answer.fails ? route.fulfill({ status: 500, json: { code: 'server_error' } }) : route.fulfill({ json: { people: answer.list } });
  });
  return answer;
}

// Somebody real stands first. The others there may be private accounts of other tests, which are only asked (008).
async function addPopularPerson(request: APIRequestContext) {
  const { username } = await createAccount(request);
  for (let i = 0; i < 5; i++) {
    await createAccount(request);
    await request.put(`${webUrl}/api/profiles/${username}/follow`);
  }
}

test('[019-AC1] up to five people with an avatar, a username and a name', async ({ page }) => {
  await fakeList(page, made(5).map((person, i) => ({ ...person, avatar: i === 0 ? `${filesUrl}/files/face` : null })));
  await page.route(`${filesUrl}/files/face`, (route) => route.fulfill({ contentType: 'image/png', body: png(8, 8) }));

  await page.goto('/');

  await expect(people(page)).toHaveCount(5);
  for (const [i, { username, name }] of made(5).entries()) {
    await expect(people(page).nth(i)).toContainText(username);
    await expect(people(page).nth(i)).toContainText(name);
  }
  await expect.poll(() => people(page).first().locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(8);
  await expect(people(page).nth(1).locator('img')).toHaveCount(0);
});

test('[019-AC3] «Follow» follows at once, the person stays until Home is opened again', async ({ page, request }) => {
  await addPopularPerson(request);
  await page.goto('/');
  // a real person of the test database
  const username = (await people(page).first().getByRole('link').getAttribute('href'))!.slice(1);
  const row = people(page).filter({ hasText: username });
  const followed = async () => (await (await page.request.get(`${webUrl}/api/profiles/${username}`)).json()).followed;

  await row.getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Unfollow', exact: true })).toBeVisible();
  expect(await followed()).toBe(true);
  await expect(people(page).first()).toContainText(username);

  await row.getByRole('button', { name: 'Unfollow', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
  expect(await followed()).toBe(false);
  await row.getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Unfollow', exact: true })).toBeVisible();

  // the return of the internet is not a new opening
  await page.context().setOffline(true);
  await page.context().setOffline(false);
  await page.waitForTimeout(500);
  await expect(people(page).first()).toContainText(username);

  const menu = page.getByRole('navigation').first();
  await menu.getByRole('link', { name: 'Reels' }).click();
  await expect(page).toHaveURL('/reels');
  await menu.getByRole('link', { name: 'Home' }).click();
  await expect(people(page).first()).toBeVisible();
  await expect(row).toHaveCount(0);
});

test('[019-AC3] on a narrow screen the block also stays after the first follow', async ({ page, request }) => {
  await addPopularPerson(request);
  await page.setViewportSize(narrow);
  await page.goto('/');

  await button(page, 'Follow').first().click();
  await expect(button(page, 'Unfollow')).toBeVisible();
  await expect(people(page).first()).toBeVisible();

  await page.reload();
  await expect(posts(page).first().or(page.getByText('New posts will show up here.'))).toBeVisible();
  await expect(block(page)).toBeHidden();
});

test('[019-AC3] a follow that failed is said next to the person and can be repeated', async ({ page }) => {
  await page.route('**/api/profiles/*/follow', (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable' } }));
  await page.goto('/');

  await button(page, 'Follow').first().click();

  await expect(people(page).first().getByRole('alert')).toHaveText("Couldn't save. Try again.");
  await expect(button(page, 'Unfollow')).toHaveCount(0);
  await expect(button(page, 'Follow').first()).toBeEnabled();
});

test('[019-AC4] the avatar and the name open the profile', async ({ page }) => {
  for (const part of ['avatar', 'name']) {
    await page.goto('/');
    const link = people(page).first().getByRole('link');
    const href = (await link.getAttribute('href'))!;

    await (part === 'avatar' ? link.locator('> span').first() : link.locator('> span').last()).click();

    await expect(page).toHaveURL(href);
    await expect(page.getByRole('main').getByRole('heading', { name: href.slice(1) })).toBeVisible();
  }
});

test('[019-AC5] beside the feed from 1280 px, above it on a narrower screen', async ({ page }) => {
  await fakeList(page, made(5));
  await fakeFeed(page, madeUpPosts(3));
  await page.setViewportSize(wide);
  await page.goto('/');
  await expect(people(page)).toHaveCount(5);
  await expect(posts(page)).toHaveCount(3);
  const boxes = async () => [(await block(page).boundingBox())!, (await posts(page).first().boundingBox())!] as const;

  const [beside, feed] = await boxes();
  expect(beside.x).toBeGreaterThanOrEqual(feed.x + feed.width);
  expect(beside.y).toBeLessThan(feed.y + 100);

  for (const width of [1279, 768, 360]) {
    await page.setViewportSize({ width, height: 800 });
    const [above, below] = await boxes();
    expect(above.y + above.height, `${width}px`).toBeLessThanOrEqual(below.y);
  }
});

test('[019-AC5] whoever follows somebody sees the block only on a wide screen', async ({ page, request }) => {
  await addPopularPerson(request);
  await page.setViewportSize(wide);
  await page.goto('/');
  const username = (await people(page).first().getByRole('link').getAttribute('href'))!.slice(1);
  await page.request.put(`${webUrl}/api/profiles/${username}/follow`);
  await page.reload();
  await expect(people(page).first()).toBeVisible();

  await page.setViewportSize(narrow);
  await expect(block(page)).toBeHidden();
});

test('[019-AC6] with nobody to show there is no block', async ({ page }) => {
  const list = await fakeList(page, []);
  await fakeFeed(page, madeUpPosts(2));

  await page.goto('/');

  await expect(posts(page)).toHaveCount(2);
  await expect.poll(() => list.asked).toBe(1);
  await expect(block(page)).toHaveCount(0);
});

test('[019-AC6] when the list fails, the feed works, and «Try again» loads the list', async ({ page }) => {
  const list = await fakeList(page, made(2));
  list.fails = true;
  await fakeFeed(page, madeUpPosts(2));

  await page.goto('/');

  await expect(posts(page)).toHaveCount(2);
  await expect(block(page).getByText("Couldn't load. Check your connection and try again.")).toBeVisible();

  list.fails = false;
  await button(page, 'Try again').click();
  await expect(people(page)).toHaveCount(2);
  await expect(posts(page)).toHaveCount(2);
});

for (const locale of ['en', 'ru'] as const) {
  test(`[019-AC8] both themes and 360 to 1920 px, with the longest names (${locale})`, async ({ page }) => {
    const title = { en: 'Recommended for you', ru: 'Рекомендации для вас' }[locale];
    await fakeList(page, Array.from({ length: 5 }, longest));
    await fakeFeed(page, madeUpPosts(2));
    await page.route('**/api/profiles/*/follow', (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable' } }));

    for (const theme of ['light', 'dark'] as const) {
      await prefer(page.request, { locale, theme });
      await page.goto('/');
      await expect(block(page).getByRole('heading')).toHaveText(title);
      await button(page, { en: 'Follow', ru: 'Подписаться' }[locale]).first().click();
      await expect(block(page).getByRole('alert')).toBeVisible();

      for (const width of [360, 414, 767, 768, 1024, 1279, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(block(page)).toBeVisible();
        // the row of Stories above it is wider than a phone on purpose: it scrolls in itself
        const outside = await block(page).evaluate((block) => {
          const page = document.documentElement;
          const wide = [block, ...block.querySelectorAll('*')].filter((element) => element.getBoundingClientRect().right > page.clientWidth + 1);
          return [page.scrollWidth - page.clientWidth, wide.length];
        });
        expect(outside, `${theme} ${width}px`).toEqual([0, 0]);
      }
      expect(await lowContrast(page), theme).toEqual([]);
    }
  });
}

test('[019-AC8] the keyboard reaches the block before the feed, follows and opens a profile', async ({ page, request }) => {
  await addPopularPerson(request);
  await fakeFeed(page, madeUpPosts(2));
  // the row of Stories comes first, here with one's own circle only
  await fakeTray(page, []);
  await page.goto('/');
  const row = people(page).first();
  const link = row.getByRole('link');
  await expect(posts(page)).toHaveCount(2);
  await expect(link).toBeVisible();

  await page.getByRole('main').focus();
  const stories = page.getByRole('region', { name: 'Stories' }).getByRole('button');
  for (const button of await stories.all()) {
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await page.keyboard.press('Tab');
  const follow = row.getByRole('button');
  await expect(follow).toBeFocused();
  // many buttons have the same name: the person is said too
  await expect(follow).toHaveAccessibleDescription(new RegExp((await link.getAttribute('href'))!.slice(1)));

  await page.keyboard.press('Enter');
  await expect(row.getByRole('button', { name: 'Unfollow' })).toBeVisible();
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).not.toHaveURL('/');
});
