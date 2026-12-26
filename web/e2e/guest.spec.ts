import { createAccount, expect, password, test, uniqueName, webUrl, type Page } from './fixtures';
import { publish } from './posts';
import { sections } from './sections';

test.use({ guest: true });

const loginButton = (page: Page) => page.getByRole('button', { name: 'Log in' });
const next = (path: string) => `/login?next=${encodeURIComponent(path)}`;

test('[002-AC1] a guest sees the login screen instead of every section', async ({ page }) => {
  for (const section of sections) {
    await page.goto(section.path);

    await expect(page).toHaveURL(next(section.path));
    await expect(loginButton(page)).toBeVisible();
  }
});

const sessions = { 'no cookie': '', 'a made-up session': 'session=made-up', 'an ended session': 'ended' };

for (const [name, cookie] of Object.entries(sessions)) {
  test(`[002-AC2] with ${name} the answer has neither the menu nor the section`, async ({ page, request }) => {
    let header = cookie;
    if (cookie === 'ended') {
      await createAccount(request);
      header = `session=${(await request.storageState()).cookies.find((item) => item.name === 'session')!.value}`;
      await request.post(`${webUrl}/api/auth/logout`);
    }

    for (const section of sections) {
      const res = await page.request.get(section.path, { headers: header ? { Cookie: header } : {}, maxRedirects: 0 });

      expect(res.status()).toBe(307);
      expect(res.headers().location).toBe(next(section.path));
      const body = await res.text();
      expect(body).not.toContain('<nav');
      expect(body).not.toContain('will appear here');
    }
  });
}

test('[002-AC2] a made-up session does not open a section inside a frame either', async ({ page }) => {
  const res = await page.request.get('/reels', {
    headers: { Cookie: 'session=made-up', 'Sec-Fetch-Dest': 'iframe' },
    maxRedirects: 0,
  });

  expect(res.status()).toBe(307);
});

test('[005-AC55] a guest gets the same login for a real and an invented post, and the post after login', async ({ page, context }) => {
  const account = await createAccount(page.request);
  const post = await publish(page.request);
  await context.clearCookies();

  for (const id of ['01a2a98e-2c9d-7562-b2d7-cd435acf9afc', post.id]) {
    const res = await page.request.get(`/p/${id}`, { maxRedirects: 0 });
    expect([res.status(), res.headers().location]).toEqual([307, next(`/p/${id}`)]);

    await page.goto(`/p/${id}`);
    await expect(loginButton(page)).toBeVisible();
    await expect(page.getByText(post.caption)).toHaveCount(0);
  }

  await page.getByLabel('Username or email').fill(account.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await loginButton(page).click();

  await expect(page).toHaveURL(`/p/${post.id}`);
});

test('[002-AC50] neither the password nor the session appears in an address', async ({ page, context, browser }) => {
  const addresses: string[] = [];
  page.on('request', (request) => addresses.push(request.url()));
  const account = await createAccount(page.request);
  await context.clearCookies();

  await page.goto('/reels');
  await page.getByLabel('Username or email').fill(account.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await loginButton(page).click();
  await expect(page).toHaveURL('/reels');
  await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click();
  await expect(page).toHaveURL('/explore');

  // a form sent before the scripts load
  const plain = await browser.newContext({ javaScriptEnabled: false });
  const second = await plain.newPage();
  second.on('request', (request) => addresses.push(request.url()));
  await second.goto(`${webUrl}/login`);
  await second.getByLabel('Username or email').fill(account.username);
  await second.getByLabel('Password', { exact: true }).fill(password);
  await loginButton(second).click();
  await second.waitForLoadState();
  addresses.push(second.url());
  await plain.close();

  const session = (await context.cookies()).find((item) => item.name === 'session')!.value;
  for (const address of addresses) {
    expect(decodeURIComponent(address).replaceAll('+', ' ')).not.toContain(password);
    expect(address).not.toContain(session);
  }
});

test('[004-AC28] a guest gets the same login for a real and an invented person, and the page after login', async ({ page, context }) => {
  const account = await createAccount(page.request);
  await context.clearCookies();

  for (const username of [uniqueName(), account.username]) {
    for (const path of [`/${username}`, `/${username}/followers`, `/${username}/following`]) {
      const res = await page.request.get(path, { maxRedirects: 0 });
      expect([res.status(), res.headers().location]).toEqual([307, next(path)]);
      expect(await res.text()).not.toContain('<nav');
    }
  }

  await page.goto(`/${account.username}/followers`);
  await page.getByLabel('Username or email').fill(account.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await loginButton(page).click();

  await expect(page).toHaveURL(`/${account.username}/followers`);
});

test('[004-AC28] the files that browsers and search engines ask for are not people', async ({ page }) => {
  for (const path of ['/favicon.ico', '/robots.txt', '/sitemap.xml']) {
    const res = await page.request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).not.toBe(307);
  }
});
