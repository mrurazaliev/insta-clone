import { randomBytes } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const siteUrl = process.env.LIVE_SITE_URL ?? 'https://insta-clone-site.onrender.com';
const serverUrl = process.env.LIVE_SERVER_URL ?? 'https://insta-clone-server-4hsr.onrender.com';
// answered by the test itself
const foreignUrl = 'https://foreign.test/';
const password = 'correct horse';

// Accounts of these checks are called test_… and are deleted by hand, so every name is printed.
function newAccount() {
  const username = `test_${randomBytes(6).toString('hex')}`;
  return { email: `${username}@example.com`, username, password, locale: 'en', theme: 'device' };
}

async function signUp(request: APIRequestContext) {
  const account = newAccount();
  const res = await request.post(`${siteUrl}/api/auth/register`, { data: account });
  expect(res.status()).toBe(201);
  console.log(`account to delete: ${account.username}`);
  return account;
}

const readAccount = async (request: APIRequestContext) => (await request.get(`${siteUrl}/api/account`)).json();

const loginButton = (page: Page) => page.getByRole('button', { name: 'Log in' });
const hacked = (page: Page) => page.evaluate(() => 'hacked' in window);

// Puts foreign HTML into the login page, keeping the headers it came with.
async function inject(page: Page, html: string) {
  await page.route(`${siteUrl}/login`, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('</body>', `${html}</body>`);
    await route.fulfill({ response, body });
  });
  await page.goto(`${siteUrl}/login`);
  await expect(loginButton(page)).toBeVisible();
  // the foreign part is really on the page
  await expect(page.locator('#foreign')).toBeAttached();
}

async function openForeignPage(page: Page, body: string) {
  await page.route(foreignUrl, (route) => route.fulfill({ contentType: 'text/html', body }));
  await page.goto(foreignUrl);
}

// both programs may be asleep
test.beforeAll(async ({ request }) => {
  test.setTimeout(240_000);
  const answer = async () => {
    const res = await request.get(`${siteUrl}/api/health`).catch(() => null);
    return res ? res.text() : 'no answer';
  };
  await expect.poll(answer, { timeout: 180_000, intervals: [3_000] }).toBe('{"ok":true}');
});

test('[003-AC1] a guest gets the login screen over https', async ({ page }) => {
  const response = await page.goto(siteUrl);

  await expect(loginButton(page)).toBeVisible();
  expect(new URL(page.url()).protocol).toBe('https:');
  expect(await response!.securityDetails()).not.toBeNull();
});

test('[003-AC2] http:// leads to https://', async ({ request }) => {
  const res = await request.get(`${siteUrl.replace('https:', 'http:')}/login`, { maxRedirects: 0 });

  expect([301, 302, 307, 308]).toContain(res.status());
  expect(res.headers().location).toBe(`${siteUrl}/login`);
});

test('[003-AC3] [003-AC37] a person stays logged in after the browser was closed, and the session is protected', async ({ page, browser }) => {
  const account = newAccount();
  await page.goto(`${siteUrl}/register`);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Username').fill(account.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(`${siteUrl}/`);
  console.log(`account to delete: ${account.username}`);

  expect(await page.evaluate(() => document.cookie)).not.toContain('session');
  const { cookies } = await page.context().storageState();
  expect(cookies.find((cookie) => cookie.name === 'session')).toMatchObject({ httpOnly: true, secure: true });

  // a closed browser keeps only the cookies that have a date
  const later = await browser.newContext({ storageState: { cookies: cookies.filter((cookie) => cookie.expires > 0), origins: [] } });
  const again = await later.newPage();
  await again.goto(siteUrl);
  await expect(again.getByText('Posts from people you follow will appear here.')).toBeVisible();
  await expect(again).toHaveURL(`${siteUrl}/`);
  await later.close();
});

test('[003-AC8] the page made for checks does not exist', async ({ page }) => {
  const response = await page.goto(`${siteUrl}/broken`);

  expect(response!.status()).toBe(404);
  await expect(page.getByText('Page not found')).toBeVisible();
});

test('[003-AC9] a script put into the page does not run', async ({ page }) => {
  await inject(page, '<script id="foreign">window.hacked = 1</script><img src="/nothing.png" onerror="window.hacked = 1">');
  await page.waitForTimeout(1_000);

  expect(await hacked(page)).toBe(false);
});

test('[003-AC9] a script of another site is not loaded', async ({ page }) => {
  let requests = 0;
  await page.route(`${foreignUrl}**`, async (route) => {
    requests += 1;
    await route.fulfill({ contentType: 'text/javascript', body: 'window.hacked = 1' });
  });

  await inject(page, `<script id="foreign" src="${foreignUrl}a.js"></script>`);
  await page.waitForTimeout(1_000);

  expect(requests).toBe(0);
  expect(await hacked(page)).toBe(false);
});

test('[003-AC9] a javascript: link runs nothing', async ({ page }) => {
  await inject(page, '<a id="foreign" href="javascript:window.hacked = 1" style="position:fixed;top:0;left:0;z-index:99">bad link</a>');

  await page.getByRole('link', { name: 'bad link' }).click();
  await page.waitForTimeout(1_000);

  expect(await hacked(page)).toBe(false);
});

test('[003-AC23] the server refuses everybody who comes past the site', async ({ request }) => {
  const { username } = await signUp(request);
  const { cookies } = await request.storageState();
  const session = `session=${cookies.find((cookie) => cookie.name === 'session')!.value}`;
  const change = { data: { theme: 'dark' } };

  const answers = [
    await request.get(`${serverUrl}/api/account`, { headers: { Cookie: session } }),
    await request.patch(`${serverUrl}/api/account`, { headers: { Cookie: session }, ...change }),
    await request.patch(`${serverUrl}/api/account`, { headers: { Cookie: session, 'X-Site-Key': 'made up' }, ...change }),
    await request.post(`${serverUrl}/api/auth/register`, { data: newAccount() }),
  ];

  for (const res of answers) {
    expect(res.status()).toBe(403);
    expect((await res.json()).code).toBe('forbidden');
  }
  // the same session works through the site, and nothing has changed
  expect(await readAccount(request)).toEqual({ username, locale: 'en', theme: 'device' });
});

test('[003-AC24] the server says without the key only that it has started', async ({ request }) => {
  const res = await request.get(`${serverUrl}/api/health`);

  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
});

test('[003-AC26] made-up addresses do not help to guess a password', async ({ request }) => {
  const { username } = await signUp(request);
  const attempt = (pass: string) =>
    request.post(`${siteUrl}/api/auth/login`, {
      headers: { 'X-Forwarded-For': `10.${[...randomBytes(3)].join('.')}` },
      data: { login: username, password: pass },
    });

  for (let i = 0; i < 5; i++) expect((await attempt(`wrong ${i}`)).status()).toBe(401);

  // now even the right password is refused
  expect((await attempt(password)).status()).toBe(429);
});

test('[003-AC36] another site cannot show ours inside its page', async ({ page }) => {
  const refusals: string[] = [];
  page.on('console', (message) => refusals.push(message.text()));

  await openForeignPage(page, `<iframe src="${siteUrl}/login" width="1200" height="600"></iframe>`);

  // Chromium says why it refused the frame
  await expect.poll(() => refusals.join(' ')).toContain('frame-ancestors');
  await expect(page.frameLocator('iframe').getByRole('button')).toHaveCount(0);
});

test('[003-AC38] a page of another site changes nothing', async ({ page }) => {
  const account = await signUp(page.request);
  const fresh = newAccount();
  const answers: number[] = [];
  page.on('response', (res) => {
    if (res.url().startsWith(`${siteUrl}/api/`)) answers.push(res.status());
  });
  await openForeignPage(page, '<p>foreign</p>');

  await page.evaluate(
    async ({ url, list }) => {
      for (const [path, body] of list) {
        await fetch(`${url}${path}`, { method: 'POST', mode: 'no-cors', credentials: 'include', body: JSON.stringify(body) });
      }
    },
    { url: siteUrl, list: [['/api/auth/logout', {}], ['/api/auth/register', fresh]] as [string, object][] },
  );

  await expect.poll(() => answers).toEqual([403, 403]);
  expect((await readAccount(page.request)).username).toBe(account.username);
});

test('[003-AC38] an older browser is told apart by the address it comes from', async ({ request }) => {
  const { username } = await signUp(request);
  const change = (origin: string) =>
    request.patch(`${siteUrl}/api/account`, { headers: { Origin: origin }, data: { theme: 'dark' } });

  expect((await change('https://foreign.test')).status()).toBe(403);
  expect(await readAccount(request)).toEqual({ username, locale: 'en', theme: 'device' });

  // our own pages still work there
  expect((await change(siteUrl)).status()).toBe(200);
});
