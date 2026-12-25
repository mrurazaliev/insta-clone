import { createAccount, expect, prefer, test, uniqueName, type Page } from './fixtures';

const content = (page: Page) => page.getByRole('main');
const number = (page: Page, label: string) => content(page).getByText(label, { exact: true }).locator('..');
const button = (page: Page, name: string) => content(page).getByRole('button', { name, exact: true });

test('[004-AC2] another person has «Follow», I have «Edit profile»', async ({ page, request, account }) => {
  const other = await createAccount(request);

  await page.goto(`/${other.username}`);
  await expect(content(page).getByRole('heading', { name: other.username })).toBeVisible();
  await expect(button(page, 'Follow')).toBeVisible();
  await expect(button(page, 'Edit profile')).toBeHidden();

  await page.goto(`/${account!.username}`);
  await expect(button(page, 'Edit profile')).toBeVisible();
  await expect(button(page, 'Follow')).toBeHidden();
});

test('[004-AC3] an unknown username is «Page not found»', async ({ page }) => {
  await page.goto(`/${uniqueName()}`);

  await expect(content(page).getByText('Page not found')).toBeVisible();
  await expect(content(page).getByRole('link', { name: 'Go to Home' })).toBeVisible();
});

test('[004-AC4] another person without posts has their own empty text', async ({ page, request }) => {
  const other = await createAccount(request);

  for (const [locale, text] of [['en', 'No posts yet'], ['ru', 'Публикаций пока нет']] as const) {
    await prefer(page.request, { locale });
    await page.goto(`/${other.username}`);
    await expect(content(page).getByText(text)).toBeVisible();
  }
});

test('[004-AC9] following and unfollowing change the button and the number', async ({ page, request }) => {
  const other = await createAccount(request);
  await page.goto(`/${other.username}`);
  await expect(number(page, 'Followers')).toContainText('0');

  await button(page, 'Follow').click();
  await expect(button(page, 'Unfollow')).toBeVisible();
  await expect(number(page, 'Followers')).toContainText('1');

  await page.reload();
  await button(page, 'Unfollow').click();
  await expect(button(page, 'Follow')).toBeVisible();
  await expect(number(page, 'Followers')).toContainText('0');
});

test('[004-AC12] a follow that failed is said and can be repeated', async ({ page, request }) => {
  const other = await createAccount(request);
  const follow = '**/api/profiles/*/follow';
  await page.route(follow, (route) =>
    route.fulfill({ status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } }),
  );
  await page.goto(`/${other.username}`);

  await button(page, 'Follow').click();
  await expect(content(page).getByText("Couldn't save. Try again.")).toBeVisible();

  await page.unroute(follow);
  await button(page, 'Follow').click();
  await expect(button(page, 'Unfollow')).toBeVisible();
});