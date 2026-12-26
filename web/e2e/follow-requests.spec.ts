import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { another, fails, follow, makePrivate } from './private';

const content = (page: Page) => page.getByRole('main');
const heading = (page: Page) => content(page).getByRole('heading', { name: /^(Follow requests|Запросы на подписку)/ });
const rows = (page: Page) => content(page).getByRole('listitem');
// below them stand the notifications, and an approved person is one of those (017)
const requests = (page: Page) => content(page).locator('section').getByRole('listitem');
const question = (page: Page) => page.getByRole('alertdialog');
const noRequests = (page: Page) => content(page).getByText('Likes, comments and new followers will appear here.');
const person = (i: number) => ({ username: `person.${i}`, name: `Name ${i}`, avatar: null });

test('[008-AC7] the requests stand in «Notifications» with their number, the newest first', async ({ page, browser, account }) => {
  await makePrivate(page);
  await page.goto('/notifications');
  await expect(noRequests(page)).toBeVisible();
  await expect(heading(page)).toBeHidden();

  const [first, second] = [await another(browser), await another(browser)];
  await follow(first.page, account!.username);
  await follow(second.page, account!.username);
  await page.reload();

  await expect(heading(page)).toHaveText('Follow requests 2');
  await expect(rows(page).nth(0)).toContainText(second.username);
  await expect(rows(page).nth(1)).toContainText(first.username);
  await rows(page).nth(1).getByRole('link').click();
  await expect(page).toHaveURL(`/${first.username}`);
});

test('[008-AC7] a long list loads its next part by itself', async ({ page }) => {
  const people = Array.from({ length: 21 }, (_, i) => person(i + 1));
  await page.route('**/api/follow-requests*', (route) =>
    route.fulfill({
      json: route.request().url().includes('after=')
        ? { count: 21, people: people.slice(20), next: null }
        : { count: 21, people: people.slice(0, 20), next: 'the-place' },
    }),
  );
  await page.goto('/notifications');

  await rows(page).nth(19).scrollIntoViewIfNeeded();

  await expect(rows(page)).toHaveCount(21);
});

test('[008-AC8] [008-AC9] an approved person sees everything, a declined one sees «Follow»', async ({ page, browser, account }) => {
  await makePrivate(page);
  const [good, other] = [await another(browser), await another(browser)];
  await follow(good.page, account!.username);
  await follow(other.page, account!.username);
  await page.goto('/notifications');

  await rows(page).filter({ hasText: good.username }).getByRole('button', { name: 'Approve' }).click();
  await expect(requests(page)).toHaveCount(1);
  await expect(heading(page)).toHaveText('Follow requests 1');
  await expect(heading(page)).toBeFocused();
  await requests(page).getByRole('button', { name: 'Decline' }).click();
  await expect(heading(page)).toBeHidden();

  await good.page.goto(`/${account!.username}`);
  await expect(content(good.page).getByRole('button', { name: 'Unfollow' })).toBeVisible();
  await expect(content(good.page).getByText('No posts yet')).toBeVisible();
  await other.page.goto(`/${account!.username}`);
  await expect(content(other.page).getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
});

test('[008-AC10] a request taken back earlier only leaves the list', async ({ page, browser, account }) => {
  await makePrivate(page);
  const other = await another(browser);
  await follow(other.page, account!.username);
  await page.goto('/notifications');
  await expect(rows(page)).toHaveCount(1);
  await other.page.request.delete(`${webUrl}/api/profiles/${account!.username}/follow`);

  await rows(page).getByRole('button', { name: 'Approve' }).click();

  await expect(noRequests(page)).toBeVisible();
  expect((await (await page.request.get(`${webUrl}/api/profiles`)).json()).followers).toBe(0);
});

test('[008-AC20] the buttons of a request wait for the answer, and an error leaves it in the list', async ({ page }) => {
  await page.route('**/api/follow-requests*', (route) => route.fulfill({ json: { count: 1, people: [person(1)], next: null } }));
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/api/follow-requests/*', async (route) => {
    await held;
    await route.fulfill(fails);
  });
  await page.goto('/notifications');

  await rows(page).getByRole('button', { name: 'Approve' }).click();
  await expect(rows(page).getByRole('button', { name: 'Approve' })).toBeDisabled();
  await expect(rows(page).getByRole('button', { name: 'Decline' })).toBeDisabled();
  answer();

  await expect(rows(page).getByRole('alert')).toHaveText("Couldn't save. Try again.");
  await expect(rows(page).getByRole('button', { name: 'Decline' })).toBeEnabled();
});

test('[008-AC11] a follower is taken away after a question, and only in my own list', async ({ page, browser, account }) => {
  const other = await another(browser);
  await follow(other.page, account!.username);
  const remove = (of: Page) => rows(of).getByRole('button', { name: 'Remove' });

  await other.page.goto(`/${account!.username}/followers`);
  await expect(rows(other.page)).toHaveCount(1);
  await expect(remove(other.page)).toHaveCount(0);

  await page.goto(`/${account!.username}/followers`);
  await remove(page).click();
  await expect(question(page)).toContainText(`Remove follower ${other.username}? We won't tell them.`);
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(rows(page)).toHaveCount(1);

  await page.route('**/api/followers/*', (route) => route.fulfill(fails), { times: 1 });
  await remove(page).click();
  await question(page).getByRole('button', { name: 'Remove' }).click();
  await expect(question(page).getByRole('alert')).toHaveText("Couldn't save. Try again.");
  await question(page).getByRole('button', { name: 'Remove' }).click();

  await expect(content(page).getByText('No followers yet')).toBeVisible();
  await content(page).getByRole('link', { name: account!.username }).click();
  await expect(content(page).getByText('0 followers')).toBeVisible();
});

test('[008-AC21] the new screens fit from 360 to 1920 px in both themes and languages', async ({ page, browser }) => {
  const long = { username: 'w'.repeat(30), name: 'Щ'.repeat(64), avatar: null };
  await page.route('**/api/follow-requests*', (route) => route.fulfill({ json: { count: 1000, people: [long, person(1)], next: null } }));
  await page.route('**/api/profiles/*/followers*', (route) => route.fulfill({ json: { people: [long], next: null } }));
  const closed = await another(browser);
  await makePrivate(closed.page);
  const { username } = await (await page.request.get(`${webUrl}/api/profiles`)).json();

  for (const [locale, theme, ready] of [
    ['en', 'dark', ['Follow requests', 'Remove', 'This account is private', 'Private account']],
    ['ru', 'light', ['Запросы на подписку', 'Убрать', 'Это закрытый аккаунт', 'Закрытый аккаунт']],
  ] as const) {
    await prefer(page.request, { locale, theme });
    for (const [i, path] of ['/notifications', `/${username}/followers`, `/${closed.username}`, '/profile'].entries()) {
      await page.goto(path);
      if (path === '/profile') await content(page).getByRole('button', { name: /^(Edit profile|Редактировать профиль)$/ }).click();
      await expect(content(page).getByText(ready[i]!).first()).toBeVisible();
      for (const width of [360, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${path} ${width}`).toBe(true);
        for (const one of await content(page).getByRole('button').all()) {
          const box = (await one.boundingBox())!;
          expect(box.x + box.width, `${path} ${width}`).toBeLessThanOrEqual(width);
        }
      }
      expect(await lowContrast(page), `${path} ${theme}`).toEqual([]);
    }
  }
});

test('[008-AC21] a request is answered from the keyboard', async ({ page, browser, account }) => {
  await makePrivate(page);
  const other = await another(browser);
  await follow(other.page, account!.username);
  await page.goto('/notifications');

  await rows(page).getByRole('link').focus();
  await page.keyboard.press('Tab');
  await expect(rows(page).getByRole('button', { name: 'Approve' })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(heading(page)).toBeHidden();
});
