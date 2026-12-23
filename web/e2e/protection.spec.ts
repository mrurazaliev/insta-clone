import { createAccount, expect, newAccount, password, test, uniqueName, visitorAddress, webUrl, type Page } from './fixtures';

const hacked = (page: Page) => page.evaluate(() => 'hacked' in window);

// Puts foreign HTML into the page the server sends, keeping the server's headers.
async function inject(page: Page, html: string) {
  await page.route('http://localhost:3100/search', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('</body>', `${html}</body>`);
    await route.fulfill({ response, body });
  });
  await page.goto('/search');
  await page.waitForLoadState('networkidle');
}

test('[001-AC32] a script that is not in the site code does not run', async ({ page }) => {
  await inject(page, '<script>window.hacked = 1</script><img src="/nothing.png" onerror="window.hacked = 1">');
  expect(await hacked(page)).toBe(false);

  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.hacked = 1';
    document.body.append(script);
  });
  expect(await hacked(page)).toBe(false);
});

test('[001-AC33] a script from another site is not loaded', async ({ page }) => {
  let requests = 0;
  await page.route('http://evil.test/**', async (route) => {
    requests += 1;
    await route.fulfill({ contentType: 'text/javascript', body: 'window.hacked = 1' });
  });

  await inject(page, '<script src="http://evil.test/a.js"></script>');
  // also when the site's own code asks for it
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.src = 'http://evil.test/b.js';
    document.body.append(script);
  });
  await page.waitForTimeout(500);

  expect(requests).toBe(0);
  expect(await hacked(page)).toBe(false);
});

test('[001-AC34] a click on a javascript: link runs nothing', async ({ page }) => {
  await inject(page, '<a href="javascript:window.hacked = 1" style="position:fixed;top:0;left:50%;z-index:99">bad link</a>');

  await page.getByRole('link', { name: 'bad link' }).click();
  await page.waitForTimeout(500);

  expect(await hacked(page)).toBe(false);
});

// a missing page counts too: from there one click leads to the whole site
for (const path of ['/', '/icon.svgx', '/_next/image-x']) {
  test(`[001-AC35] another site cannot show our ${path} inside its page`, async ({ page }) => {
    // without this Chromium blocks the frame for its own reason, and the test would prove nothing
    await page.context().grantPermissions(['local-network-access']);
    const refusals: string[] = [];
    page.on('console', (message) => refusals.push(message.text()));

    // 127.0.0.1 and localhost are two different sites to the browser
    await page.route('http://127.0.0.1:3100/foreign', (route) =>
      route.fulfill({ contentType: 'text/html', body: `<iframe src="http://localhost:3100${path}" width="1200" height="600"></iframe>` }),
    );

    await page.goto('http://127.0.0.1:3100/foreign');

    // Chromium says why it refused the frame
    await expect.poll(() => refusals.join(' ')).toContain('frame-ancestors');
    await expect(page.frameLocator('iframe').getByRole('link')).toHaveCount(0);
  });
}

test('[002-AC53] a page of another site cannot log out, log in or register', async ({ page, request, account }) => {
  // without this Chromium stops the requests for its own reason, and the test would prove nothing
  await page.context().grantPermissions(['local-network-access']);
  const victim = await createAccount(request);
  const fresh = newAccount();
  const answers: number[] = [];
  page.on('response', (response) => {
    if (response.url().startsWith(`${webUrl}/api/`)) answers.push(response.status());
  });
  await page.route('http://127.0.0.1:3100/foreign', (route) => route.fulfill({ contentType: 'text/html', body: '<p>foreign</p>' }));
  await page.goto('http://127.0.0.1:3100/foreign');

  const requests: [string, object][] = [
    ['/api/auth/logout', {}],
    ['/api/auth/login', { login: victim.username, password }],
    ['/api/auth/register', fresh],
  ];
  await page.evaluate(
    async ({ url, list }) => {
      for (const [path, body] of list) {
        await fetch(`${url}${path}`, { method: 'POST', mode: 'no-cors', credentials: 'include', body: JSON.stringify(body) });
      }
    },
    { url: webUrl, list: requests },
  );

  await expect.poll(() => answers).toEqual([403, 403, 403]);
  // still logged in as before, and no new account
  expect((await (await page.request.get(`${webUrl}/api/account`)).json()).username).toBe(account!.username);
  const login = await request.post(`${webUrl}/api/auth/login`, { data: { login: fresh.username, password } });
  expect(login.status()).toBe(401);
});

// The test server trusts one proxy, as on Render: the last address of the header is the real one.
test('[002-AC62] addresses written by the sender do not reset the count of tries', async ({ request }) => {
  const real = visitorAddress();
  const login = uniqueName();
  const attempt = (i: number) =>
    request.post(`${webUrl}/api/auth/login`, {
      headers: { 'X-Forwarded-For': `${visitorAddress()}, ${real}` },
      data: { login, password: `wrong ${i}` },
    });

  for (let i = 0; i < 5; i++) expect((await attempt(i)).status()).toBe(401);

  expect((await attempt(5)).status()).toBe(429);
});
