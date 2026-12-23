import { expect, test, webUrl } from './fixtures';

for (const path of ['/login', '/register']) {
  test(`[002-AC5] a person who is logged in gets Home instead of ${path}`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveURL('/');
  });
}

test('[002-AC48] scripts of the page cannot read the session', async ({ page, context }) => {
  await page.goto('/');

  expect(await page.evaluate(() => document.cookie)).not.toContain('session');
  const session = (await context.cookies(webUrl)).find((cookie) => cookie.name === 'session')!;
  expect(session.httpOnly).toBe(true);
});
