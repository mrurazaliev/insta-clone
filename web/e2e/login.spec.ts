import { createAccount, expect, newAccount, password, test, uniqueName, type Page } from './fixtures';

test.use({ guest: true });

const wrongText = 'Incorrect username, email or password';
const loginField = (page: Page) => page.getByLabel('Username or email');
const secret = (page: Page) => page.getByLabel('Password', { exact: true });
const loginButton = (page: Page) => page.getByRole('button', { name: 'Log in' });

async function logIn(page: Page, name: string, pass = password) {
  await loginField(page).fill(name);
  await secret(page).fill(pass);
  await loginButton(page).click();
}

for (const field of ['email', 'username'] as const) {
  test(`[002-AC21] login by ${field}`, async ({ page, request }) => {
    const account = await createAccount(request);
    await page.goto('/login');

    await logIn(page, account[field]);

    await expect(page).toHaveURL('/');
  });
}

test('[002-AC3] after login the wanted section opens, without one Home', async ({ page, request }) => {
  const account = await createAccount(request);
  await page.goto('/login?next=/reels');

  await logIn(page, account.username);

  await expect(page).toHaveURL('/reels');
});

test('[002-AC3] after registration the wanted section opens too', async ({ page }) => {
  const account = newAccount();
  await page.goto('/register?next=/explore');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Username').fill(account.username);
  await secret(page).fill(account.password);
  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(page).toHaveURL('/explore');
});

for (const next of ['https://example.com/', 'javascript:alert(1)']) {
  test(`[002-AC4] next=${next} leads to Home`, async ({ page, request }) => {
    const account = await createAccount(request);
    await page.goto(`/login?next=${encodeURIComponent(next)}`);

    await logIn(page, account.username);

    await expect(page).toHaveURL('/');
  });
}

test('[002-AC23] a wrong password and an unknown account look the same', async ({ page, request }) => {
  const account = await createAccount(request);
  await page.goto('/login');

  for (const name of [account.username, uniqueName()]) {
    const answered = page.waitForResponse('**/api/auth/login');
    await logIn(page, name, 'not the password');
    await answered;
    await expect(page.getByRole('alert').filter({ hasText: wrongText })).toBeVisible();
    await expect(page).toHaveURL('/login');
  }
});

test('[002-AC24] an empty field is said under it and nothing is sent', async ({ page }) => {
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/auth/login')) requests += 1;
  });
  await page.goto('/login');

  await loginButton(page).click();
  await expect(loginField(page)).toHaveAccessibleDescription('Fill in this field');
  await expect(secret(page)).toHaveAccessibleDescription('Fill in this field');

  await logIn(page, 'anna', '');
  await expect(loginField(page)).toHaveAccessibleDescription('');
  await expect(secret(page)).toHaveAccessibleDescription('Fill in this field');
  expect(requests).toBe(0);
});

test('[002-AC57] a closed login says in how many minutes to try again', async ({ page, request }) => {
  const account = await createAccount(request);
  await page.goto('/login');

  for (let i = 0; i < 6; i++) {
    const answered = page.waitForResponse('**/api/auth/login');
    await logIn(page, account.username, i < 5 ? 'not the password' : password);
    await answered;
  }

  await expect(page.getByText('Too many attempts. Try again in 15 min.')).toBeVisible();
  await expect(page).toHaveURL('/login');
});
