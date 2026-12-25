import { expect, prefer, test, webUrl, type Page } from './fixtures';

const myProfile = '**/api/profiles';
const content = (page: Page) => page.getByRole('main');

const save = (page: Page, name: string, bio: string) =>
  page.request.patch(`${webUrl}/api/profiles`, { data: { name, bio } });

test('[004-AC1] my profile shows username, name and bio', async ({ page, account }) => {
  await save(page, 'Anna', 'Hello\nworld');

  await page.goto('/profile');

  await expect(content(page).getByRole('heading', { name: account!.username })).toBeVisible();
  await expect(content(page).getByText('Anna', { exact: true })).toBeVisible();
  await expect(content(page).getByText('Hello world', { exact: true })).toBeVisible();
});

test('[004-AC4] without posts the number is 0 and the empty text is shown', async ({ page }) => {
  for (const [locale, label, text] of [
    ['en', 'Posts', 'Your posts will appear here. Meanwhile, find people to follow.'],
    ['ru', 'Публикации', 'Здесь появятся ваши публикации. Пока найдите людей, на которых хотите подписаться.'],
  ] as const) {
    await prefer(page.request, { locale });
    await page.goto('/profile');

    await expect(content(page).getByText(label, { exact: true }).locator('..')).toContainText('0');
    await expect(content(page).getByText(text, { exact: true })).toBeVisible();
  }
});

test('[004-AC8] HTML in the name and bio is shown as text', async ({ page }) => {
  await save(page, '<b>Anna</b>', '<script>alert(1)</script>');

  await page.goto('/profile');

  await expect(content(page).getByText('<b>Anna</b>', { exact: true })).toBeVisible();
  await expect(content(page).getByText('<script>alert(1)</script>', { exact: true })).toBeVisible();
});

test('[004-AC12] a placeholder while waiting, then an error, then «Try again» loads the profile', async ({ page, account }) => {
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route(myProfile, async (route) => {
    await held;
    await route.fulfill({ status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } });
  });
  await page.goto('/profile');
  await expect(content(page).getByRole('status', { name: 'Loading' })).toBeVisible();

  answer();
  await expect(content(page).getByText("Couldn't load. Check your connection and try again.")).toBeVisible();

  await page.unroute(myProfile);
  await content(page).getByRole('button', { name: 'Try again' }).click();
  await expect(content(page).getByRole('heading', { name: account!.username })).toBeVisible();
});