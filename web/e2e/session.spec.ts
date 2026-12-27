import { expect, password, test, webUrl, type Page } from './fixtures';
import { openAsking } from './sleeping-server';

// the site whose server cannot check the session
const cutOff = 'http://localhost:3101';
const loadError = "Couldn't load. Check your connection and try again.";

const content = (page: Page) => page.getByRole('main');
const menu = (page: Page) => page.getByRole('navigation').first();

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

test('[002-AC32] a session that ended sends to login, then back to the wanted section', async ({ page, context, request, account }) => {
  await page.goto('/notifications');
  await expect(content(page).getByText('Likes, comments and new followers will appear here.')).toBeVisible();
  // the session ends somewhere else, the browser still has its cookie
  const { value } = (await context.cookies()).find((cookie) => cookie.name === 'session')!;
  await request.post(`${webUrl}/api/auth/logout`, { headers: { Cookie: `session=${value}` } });

  await menu(page).getByRole('link', { name: 'Search' }).click();

  await expect(page).toHaveURL('/login?next=%2Fsearch');
  await page.getByLabel('Username or email').fill(account!.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/search');
});

const failures = [
  ['cannot be reached', 'abort'],
  ['is replaced by an error of the hosting', 'error'],
  ['is silent', 'silence'],
] as const;

for (const [name, kind] of failures) {
  test(`[002-AC33] when the server ${name}, an error is shown and nobody is logged out`, async ({ page }) => {
    await page.clock.install();
    await page.route('**/api/account', async (route) => {
      if (kind === 'abort') await route.abort();
      if (kind === 'error') await route.fulfill({ status: 500, body: 'Internal Server Error' });
    });

    await openAsking(page, `${cutOff}/notifications`);
    // the server may be asleep, so the section waits for it (003-AC14)
    await page.clock.fastForward(90_000);

    await expect(content(page).getByText(loadError)).toBeVisible();
    await expect(content(page).getByRole('button', { name: 'Try again' })).toBeVisible();
    await menu(page).getByRole('link', { name: 'Search' }).click();
    await expect(page).toHaveURL(`${cutOff}/search`);
  });
}

test('[002-AC73] without the check the last language and theme of the browser are used', async ({ page, context, account }) => {
  await context.addCookies([
    { name: 'locale', value: 'ru', url: webUrl },
    { name: 'theme', value: 'dark', url: webUrl },
  ]);
  // an error at once: without an answer the opening screen would stay for 90 seconds (CR-023)
  await page.route('**/api/**', (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable' } }));

  await page.goto(`${cutOff}/profile`);

  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Ещё' }).click();
  await expect(page.getByRole('menu')).not.toContainText(account!.username);
});

test('[002-AC69] too many requests is said in the section, the person stays logged in', async ({ page }) => {
  await page.route('**/api/account', (route) => route.fulfill({ status: 429, json: { code: 'too_many_requests' } }));

  await page.goto('/notifications');

  await expect(content(page).getByText('Too many requests. Try again later.')).toBeVisible();
  await expect(content(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: 'Search' })).toBeVisible();
  await expect(page).toHaveURL('/notifications');
});
