import { createAccount, expect, newAccount, test, type Page, type Route } from './fixtures';

test.use({ guest: true });

const sendFailed = "Couldn't send. Check your connection and try again.";
const tooMany = 'Too many requests. Try again later.';

const forms = [
  { path: '/login', api: '**/api/auth/login', button: 'Log in', fields: { 'Username or email': 'anna', Password: 'secret pass' } },
  {
    path: '/register',
    api: '**/api/auth/register',
    button: 'Sign up',
    fields: { Email: 'anna@example.com', Username: 'anna_free_name', Password: 'secret pass' },
  },
] as const;

async function fill(page: Page, fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value);
}

async function expectKept(page: Page, fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) await expect(page.getByLabel(label, { exact: true })).toHaveValue(value);
}

const failures: Record<string, (route: Route) => Promise<void> | void> = {
  'no internet': (route) => route.abort('internetdisconnected'),
  'an unexpected error': (route) => route.fulfill({ status: 500, body: 'Internal Server Error' }),
  'server unavailable': (route) => route.fulfill({ status: 503 }),
};

for (const form of forms) {
  for (const [name, answer] of Object.entries(failures)) {
    test(`[002-AC44] [002-AC45] ${form.path}: ${name} — a message, «Try again», the text stays`, async ({ page }) => {
      await page.route(form.api, answer);
      await page.goto(form.path);
      await fill(page, form.fields);

      await page.getByRole('button', { name: form.button }).click();

      await expect(page.getByRole('alert').filter({ hasText: sendFailed })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      await expectKept(page, form.fields);
    });
  }

  test(`[002-AC44] ${form.path}: silence for 10 seconds`, async ({ page }) => {
    await page.route(form.api, () => {});
    await page.goto(form.path);
    await fill(page, form.fields);

    await page.getByRole('button', { name: form.button }).click();
    await page.waitForTimeout(8_000);
    await expect(page.getByText(sendFailed)).toHaveCount(0);

    await expect(page.getByText(sendFailed)).toBeVisible({ timeout: 5_000 });
    await expectKept(page, form.fields);
  });

  test(`[002-AC47] ${form.path}: a form is not sent twice while the answer is awaited`, async ({ page }) => {
    const held: Route[] = [];
    await page.route(form.api, (route) => void held.push(route));
    await page.goto(form.path);
    await fill(page, form.fields);
    const button = page.getByRole('button', { name: form.button });

    await button.dblclick();
    await button.click({ force: true });
    await page.getByLabel('Password', { exact: true }).press('Enter');
    await page.waitForTimeout(500);

    expect(held).toHaveLength(1);
  });

  test(`[002-AC68] ${form.path}: too many requests is said above the button`, async ({ page }) => {
    await page.route(form.api, (route) => route.fulfill({ status: 429, json: { code: 'too_many_requests' } }));
    await page.goto(form.path);
    await fill(page, form.fields);

    await page.getByRole('button', { name: form.button }).click();

    await expect(page.getByRole('alert').filter({ hasText: tooMany })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
    await expectKept(page, form.fields);
  });
}

test('[002-AC45] the text stays after a refusal of the server too', async ({ page, request }) => {
  const taken = await createAccount(request);
  const fields = { Email: taken.email, Username: taken.username, Password: 'secret pass' };
  await page.goto('/register');
  await fill(page, fields);

  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(page.getByText('This username is taken')).toBeVisible();
  await expectKept(page, fields);
});

test('[002-AC46] «Try again» sends what is in the fields now', async ({ page }) => {
  const sent: unknown[] = [];
  await page.route('**/api/auth/login', (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 500 });
  });
  await page.goto('/login');
  await fill(page, { 'Username or email': 'anna', Password: 'first try' });
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText(sendFailed)).toBeVisible();

  await page.getByLabel('Password', { exact: true }).fill('second try');
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect.poll(() => sent).toEqual([
    { login: 'anna', password: 'first try' },
    { login: 'anna', password: 'second try' },
  ]);
});

test('[002-AC63] the registration limit of an address is said on the form', async ({ page }) => {
  // the fixture gives every test its own address: fill its hour
  for (let i = 0; i < 20; i++) await createAccount(page.request);
  await page.context().clearCookies();
  const account = newAccount();
  await page.goto('/register');
  await fill(page, { Email: account.email, Username: account.username, Password: account.password });

  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(page.getByRole('alert').filter({ hasText: tooMany })).toBeVisible();
});
