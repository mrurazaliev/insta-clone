import { createAccount, expect, prefer, test, webUrl, type Page } from './fixtures';

const content = (page: Page) => page.getByRole('main');
const link = (page: Page, name: string | RegExp) => content(page).getByRole('link', { name });
const followers = '**/api/profiles/*/followers*';

test('[004-AC11] the numbers open the lists, and a person in a list opens their profile', async ({ page, request, account }) => {
  const other = await createAccount(request);
  await page.request.put(`${webUrl}/api/profiles/${other.username}/follow`);

  await page.goto(`/${other.username}`);
  await link(page, /followers?$/).click();
  await expect(page).toHaveURL(`/${other.username}/followers`);
  await expect(content(page).getByRole('heading', { name: 'Followers' })).toBeVisible();

  await link(page, account!.username).click();
  await expect(page).toHaveURL(`/${account!.username}`);
  await link(page, /following$/).click();
  await expect(link(page, other.username)).toBeVisible();
});

test('[004-AC11] a long list loads its next part by itself', async ({ page }) => {
  const people = Array.from({ length: 21 }, (_, i) => ({ username: `person.${i + 1}`, name: '' }));
  await page.route(followers, (route) =>
    route.fulfill({
      json: route.request().url().includes('after=')
        ? { people: people.slice(20), next: null }
        : { people: people.slice(0, 20), next: 'the-place' },
    }),
  );
  await page.goto('/anna/followers');

  await content(page).getByRole('link', { name: 'person.20', exact: true }).scrollIntoViewIfNeeded();

  await expect(content(page).getByRole('link', { name: 'person.21', exact: true })).toBeVisible();
});

test('[004-AC12] an empty list has its own text in both languages', async ({ page, account }) => {
  for (const [locale, noFollowers, noFollowing] of [
    ['en', 'No followers yet', 'Not following anyone yet'],
    ['ru', 'Подписчиков пока нет', 'Подписок пока нет'],
  ] as const) {
    await prefer(page.request, { locale });
    await page.goto(`/${account!.username}/followers`);
    await expect(content(page).getByText(noFollowers)).toBeVisible();
    await page.goto(`/${account!.username}/following`);
    await expect(content(page).getByText(noFollowing)).toBeVisible();
  }
});

test('[004-AC12] a list that failed says so and loads again', async ({ page, account }) => {
  await page.route(followers, (route) =>
    route.fulfill({ status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } }),
  );
  await page.goto(`/${account!.username}/followers`);
  await expect(content(page).getByText("Couldn't load. Check your connection and try again.")).toBeVisible();

  await page.unroute(followers);
  await content(page).getByRole('button', { name: 'Try again' }).click();
  await expect(content(page).getByText('No followers yet')).toBeVisible();
});