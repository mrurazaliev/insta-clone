import { chooseInMore, expect, password, test, webUrl, type Page } from './fixtures';
import { loadError, serverError } from './panels';
import { publish } from './posts';
import { main } from './reactions';
import { clip } from './videos';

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
  // the question hides the window behind it, so it is awaited first: both close when the server has answered
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await page.request.get(`${webUrl}/api/archive/posts/${post.id}`)).status()).toBe(404);
});

test('[016-AC26] while a post is loading, and when it is gone, the message is in the window', async ({ page }) => {
  const post = await publish(page.request);
  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).status()).toBe(204);

  await page.goto('/archive');
  await main(page).getByRole('button', { name: 'Posts', exact: true }).click();
  await page.route(`**/api/archive/posts/${post.id}`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await main(page).locator('button img').first().click();
  await expect(page.getByRole('dialog').getByRole('status', { name: 'Loading' })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Restore', exact: true })).toBeVisible();

  await page.unroute(`**/api/archive/posts/${post.id}`);
  await page.route(`**/api/archive/posts/${post.id}`, (route) => route.fulfill({ status: 404, json: { code: 'not_found' } }));
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await main(page).locator('button img').first().click();
  await expect(page.getByRole('dialog').getByText('Post unavailable')).toBeVisible();
});

test('[016-AC25] a failed post view keeps Try again in the window', async ({ page }) => {
  const post = await publish(page.request);
  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).status()).toBe(204);

  await page.goto('/archive');
  await main(page).getByRole('button', { name: 'Posts', exact: true }).click();
  await page.route(`**/api/archive/posts/${post.id}`, serverError);
  await main(page).locator('button img').first().click();
  await expect(page.getByRole('dialog').getByText(loadError)).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('[016-AC26] a deleted post with a video is shown as a video in the archive', async ({ page }) => {
  const post = await publish(page.request, { videos: [clip('silent.mp4')] });
  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).status()).toBe(204);

  await page.goto('/archive');
  await main(page).getByRole('button', { name: 'Posts', exact: true }).click();
  await main(page).locator('button img').first().click();
  await expect(page.getByRole('dialog').locator('video')).toBeVisible();
});

test('[016-AC27] a restored old post keeps its place by the date on the profile', async ({ page }) => {
  const older = await publish(page.request, { caption: 'older' });
  expect((await page.request.delete(`${webUrl}/api/posts/${older.id}`)).status()).toBe(204);
  const newer = await publish(page.request, { caption: 'newer' });

  await page.goto('/archive');
  await main(page).getByRole('button', { name: 'Posts', exact: true }).click();
  await main(page).locator('button img').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restore', exact: true }).click();

  await page.goto('/profile');
  const cells = main(page).locator('a[href^="/p/"]');
  await expect(cells.first()).toHaveAttribute('href', `/p/${newer.id}`);
  await expect(cells.nth(1)).toHaveAttribute('href', `/p/${older.id}`);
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
