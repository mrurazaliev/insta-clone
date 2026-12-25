import { createAccount, expect, test, type Page } from './fixtures';
import { png } from './pictures';
import { publish } from './posts';

const content = (page: Page) => page.getByRole('main');
const photo = (page: Page, name: string) => content(page).getByRole('img', { name });
const width = (page: Page, name: string) => photo(page, name).evaluate((img: HTMLImageElement) => img.naturalWidth);

test('[004-AC1] the grid shows the posts of a person and opens them', async ({ page, request }) => {
  const { username } = await createAccount(request);
  const post = await publish(request, { photos: [png(300, 300), png(300, 300)] });

  await page.goto(`/${username}`);

  await expect(content(page).getByText('Posts', { exact: true }).locator('..')).toContainText('1');
  const name = `Photo 1 of 2 by ${username}`;
  await expect.poll(() => width(page, name)).toBeGreaterThan(0);

  await photo(page, name).click();
  await expect(page).toHaveURL(`/p/${post.id}`);
});

test('[004-AC12] a photo of the grid whose link does not work gets a new one', async ({ page, account }) => {
  await publish(page.request);
  let failed = false;
  await page.route('http://127.0.0.1:4102/**', (route) => {
    if (failed) return route.continue();
    failed = true;
    return route.abort();
  });

  await page.goto('/profile');

  await expect.poll(() => width(page, `Photo 1 of 1 by ${account!.username}`)).toBeGreaterThan(0);
  expect(failed).toBe(true);
});