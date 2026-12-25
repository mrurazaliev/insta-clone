import { expect, filesUrl, test, type Page } from './fixtures';
import { publish } from './posts';
import { openAsking, sleepingServer } from './sleeping-server';

const failed = "Couldn't load the photo";

const photo = (page: Page) => page.getByRole('main').getByRole('img', { name: 'Photo 1 of 1 by' });
const seen = (page: Page) => expect.poll(() => photo(page).evaluate((img: HTMLImageElement) => img.naturalWidth).catch(() => 0)).toBeGreaterThan(0);

// The storage refuses the first `count` requests, as it does when a link has expired.
async function refuseLinks(page: Page, count: number) {
  const storage = { asked: 0, left: count };
  await page.route(`${filesUrl}/**`, async (route) => {
    storage.asked += 1;
    if (storage.left <= 0) return route.continue();
    storage.left -= 1;
    await route.fulfill({ status: 403, contentType: 'application/xml', body: '<Error><Code>AccessDenied</Code></Error>' });
  });
  return storage;
}

test('[005-AC49] a new link is asked for when the old one has expired', async ({ page }) => {
  const { id } = await publish(page.request);
  const storage = await refuseLinks(page, 1);

  await page.goto(`/p/${id}`);

  await seen(page);
  await expect(page.getByText(failed)).toHaveCount(0);
  expect(storage.asked).toBe(2);
});

test('[005-AC50] when the new link fails too, the photo says so, and «Try again» works', async ({ page }) => {
  const { id } = await publish(page.request);
  const storage = await refuseLinks(page, 2);
  await page.goto(`/p/${id}`);
  await expect(page.getByText(failed)).toBeVisible();
  // the rest of the post stays
  await expect(page.getByText('a quiet evening')).toBeVisible();
  expect(storage.asked).toBe(2);

  await page.getByRole('main').getByRole('button', { name: 'Try again' }).click();

  await seen(page);
  await expect(page.getByText(failed)).toHaveCount(0);
});

test('[005-AC50] when the server gives no new link, the photo says so', async ({ page }) => {
  const { id } = await publish(page.request);
  await refuseLinks(page, 1);
  let asked = 0;
  await page.route(`**/api/posts/${id}`, (route) => {
    asked += 1;
    return asked === 1 ? route.continue() : route.fulfill({ status: 500, json: { code: 'server_error' } });
  });

  await page.goto(`/p/${id}`);

  await expect(page.getByText(failed)).toBeVisible();
  await expect(page.getByText('a quiet evening')).toBeVisible();
});

test('[005-AC75] while the server wakes up there is a placeholder, and the error comes only after 90 seconds', async ({ page }) => {
  const { id } = await publish(page.request);
  await page.clock.install();
  // the post is shown, but its photo has not come yet
  let refuse = () => {};
  const held = new Promise<void>((resolve) => (refuse = resolve));
  await page.route(`${filesUrl}/**`, async (route) => {
    await held;
    await route.fulfill({ status: 403 });
  });
  await openAsking(page, `/p/${id}`);
  await expect(page.getByText('a quiet evening')).toBeVisible();

  const server = await sleepingServer(page);
  refuse();
  await expect.poll(() => server.count(`GET /api/posts/${id}`)).toBe(1);
  await page.clock.fastForward(80_000);
  await page.waitForTimeout(500);
  await expect(page.getByText(failed)).toHaveCount(0);
  await expect(page.locator('[data-state="renewing"]')).toBeVisible();
  await expect(page.locator('[data-state="renewing"] line')).toHaveCount(12);

  await page.clock.fastForward(10_000);
  await expect(page.getByText(failed)).toBeVisible();
});
