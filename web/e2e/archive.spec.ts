import { chooseInMore, expect, password, test, webUrl, type Page } from './fixtures';
import { serverError } from './panels';
import { publish } from './posts';
import { main } from './reactions';

const loginButton = (page: Page) => page.getByRole('button', { name: 'Log in' });

test('[016-AC3] [016-AC40] a guest sees the login, then the archive', async ({ page, context }) => {
  await context.clearCookies();
  await page.goto('/archive');
  await expect(page).toHaveURL(`/login?next=${encodeURIComponent('/archive')}`);
  await expect(loginButton(page)).toBeVisible();
  await expect(page.getByText('Nothing in the archive yet')).toHaveCount(0);
});

test('[016-AC3] after login the archive page opens', async ({ page, account, context }) => {
  await context.clearCookies();
  await page.goto('/archive');
  await page.getByLabel('Username or email').fill(account!.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await loginButton(page).click();
  await expect(page).toHaveURL('/archive');
  await expect(main(page).getByRole('heading', { name: 'Archive' })).toBeVisible();
});

test('[016-AC1] [016-AC21] [016-AC26] the archive shows three tabs and an empty text', async ({ page }) => {
  await page.goto('/archive');
  await expect(main(page).getByRole('heading', { name: 'Archive' })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Stories', exact: true })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Posts', exact: true })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Reels', exact: true })).toBeVisible();
  await expect(main(page).getByText('Nothing in the archive yet')).toBeVisible();
});

test('[016-AC5] [016-AC6] [016-AC29] a deleted post is restored without a question and erased only after one', async ({ page }) => {
  const post = await publish(page.request);
  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).status()).toBe(204);

  await page.goto('/archive');
  await main(page).getByRole('button', { name: 'Posts', exact: true }).click();
  await main(page).locator('button img').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect((await page.request.get(`${webUrl}/api/posts/${post.id}`)).status()).toBe(200);
  await page.goto('/profile');
  await expect(main(page).locator(`a[href="/p/${post.id}"]`)).toBeVisible();
  await page.goto('/');
  await expect(main(page).locator(`a[href="/p/${post.id}"]`).first()).toBeVisible();

  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).status()).toBe(204);
  await page.goto('/archive');
  await main(page).getByRole('button', { name: 'Posts', exact: true }).click();
  await main(page).locator('button img').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete forever', exact: true }).click();
  await expect(page.getByRole('alertdialog', { name: 'Delete forever? It cannot be restored.' })).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete forever', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete forever', exact: true }).click();
  expect((await page.request.get(`${webUrl}/api/archive/posts/${post.id}`)).status()).toBe(404);
});

test('[016-AC24] the archive is in Russian when that language is chosen', async ({ page }) => {
  await page.goto('/archive');
  await chooseInMore(page, 'Русский');
  await expect(main(page).getByRole('heading', { name: 'Архив' })).toBeVisible();
  await expect(main(page).getByText('В архиве пока ничего нет')).toBeVisible();
});

test('[016-AC25] a failed archive load keeps Try again', async ({ page }) => {
  await page.route('**/api/archive/stories', serverError);
  await page.goto('/archive');
  await expect(main(page).getByRole('button', { name: 'Try again' })).toBeVisible();
});
