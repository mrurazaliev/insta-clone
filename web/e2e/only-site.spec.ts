import { createAccount, expect, newAccount, password, siteKey, test, uniqueName, visitorAddress, webUrl } from './fixtures';

// the address of the server itself, past the site
const serverUrl = 'http://localhost:4100';

test('[003-AC23] the server refuses a person who calls it past the site', async ({ page, request, account }) => {
  // the browser sends the session to this address too: a cookie does not depend on the port
  const read = await page.request.get(`${serverUrl}/api/account`);
  const change = await page.request.patch(`${serverUrl}/api/account`, { data: { theme: 'dark' } });
  const register = await request.post(`${serverUrl}/api/auth/register`, { data: newAccount() });

  for (const res of [read, change, register]) {
    expect(res.status()).toBe(403);
    expect((await res.json()).code).toBe('forbidden');
  }
  // through the site the same session works, and nothing has changed
  const res = await page.request.get(`${webUrl}/api/account`);
  expect(await res.json()).toEqual({ username: account!.username, locale: 'en', theme: 'device' });
});

test('[003-AC23] a key written by the visitor is replaced by the key of the site', async ({ page }) => {
  const res = await page.request.get(`${webUrl}/api/account`, { headers: { 'X-Site-Key': 'made up' } });

  expect(res.status()).toBe(200);
});

test('[003-AC23] the site never shows its key', async ({ page, request, account }) => {
  // this is the right key, otherwise the search below proves nothing
  const direct = await request.get(`${serverUrl}/api/account`, { headers: { 'X-Site-Key': siteKey } });
  expect((await direct.json()).code).toBe('login_required');

  const answers: Promise<string>[] = [];
  page.on('response', (res) => {
    answers.push(
      Promise.all([res.allHeaders(), res.text().catch(() => '')]).then(([headers, body]) => JSON.stringify(headers) + body),
    );
  });
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click();
  await expect(page).toHaveURL('/explore');
  await page.waitForLoadState('networkidle');

  const all = (await Promise.all(answers)).join('\n');
  // pages, scripts and answers of the server are really there
  expect(all).toContain('<html');
  expect(all).toContain(account!.username);
  expect(all).not.toContain(siteKey);
});

// The test server trusts one proxy: the last address is the real one, the first is made up by the visitor.
test('[003-AC26] a made-up address does not help to guess a password', async ({ request }) => {
  const { username } = await createAccount(request);
  const real = visitorAddress();
  const attempt = (url: string, pass: string) =>
    request.post(`${url}/api/auth/login`, {
      headers: { 'X-Forwarded-For': `${visitorAddress()}, ${real}` },
      data: { login: username, password: pass },
    });

  for (let i = 0; i < 5; i++) expect((await attempt(webUrl, `wrong ${uniqueName()}`)).status()).toBe(401);

  // now even the right password is refused, and there is no way around the site
  expect((await attempt(webUrl, password)).status()).toBe(429);
  expect((await attempt(serverUrl, password)).status()).toBe(403);
});
