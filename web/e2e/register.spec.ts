import { createAccount, expect, newAccount, password, test, uniqueName, webUrl, type Page } from './fixtures';

test.use({ guest: true });

const required = 'Fill in this field';
const emailRule = 'Enter an email like name@example.com';
const usernameRule = "Up to 30 characters: Latin letters, numbers, periods and underscores. A period can't be first, last or doubled";
const emailTaken = 'An account with this email already exists';
const usernameTaken = 'This username is taken';

const email = (page: Page) => page.getByLabel('Email');
const username = (page: Page) => page.getByLabel('Username');
const secret = (page: Page) => page.getByLabel('Password', { exact: true });
const signUpButton = (page: Page) => page.getByRole('button', { name: 'Sign up' });

async function fill(page: Page, values: { email: string; username: string; password: string }) {
  await email(page).fill(values.email);
  await username(page).fill(values.username);
  await secret(page).fill(values.password);
  await signUpButton(page).click();
}

async function savedAccount(page: Page) {
  return (await page.request.get(`${webUrl}/api/account`)).json();
}

test('[002-AC11] good values create an account and let the person in', async ({ page }) => {
  const account = newAccount();
  await page.goto('/register');

  await fill(page, account);

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('navigation').first()).toBeVisible();
  expect(await savedAccount(page)).toEqual({ username: account.username, locale: 'en', theme: 'device' });
});

test('[002-AC12] each wrong field gets its text and nothing is sent', async ({ page }) => {
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/auth/register')) requests += 1;
  });
  await page.goto('/register');

  await signUpButton(page).click();
  await expect(page.getByText(required)).toHaveCount(3);

  await fill(page, { email: 'a@b', username: '.anna', password: '1234567' });

  await expect(email(page)).toHaveAccessibleDescription(emailRule);
  await expect(username(page)).toHaveAccessibleDescription(usernameRule);
  await expect(secret(page)).toHaveAccessibleDescription('At least 8 characters');
  await expect(page).toHaveURL('/register');

  await fill(page, { email: 'a@b.co', username: 'anna', password: 'a'.repeat(129) });
  await expect(secret(page)).toHaveAccessibleDescription('No more than 128 characters');
  expect(requests).toBe(0);
});

test('[002-AC13] a change of a field removes its error, even while the value is still bad', async ({ page }) => {
  await page.goto('/register');
  await signUpButton(page).click();
  await expect(page.getByText(required)).toHaveCount(3);

  await email(page).fill('a');

  await expect(email(page)).toHaveAccessibleDescription('');
  await expect(page.getByText(required)).toHaveCount(2);
});

test('[002-AC15] a taken email is said under the email, and goes away on typing', async ({ page, request }) => {
  const taken = await createAccount(request);
  await page.goto('/register');

  await fill(page, newAccount({ email: taken.email.toUpperCase() }));

  await expect(email(page)).toHaveAccessibleDescription(emailTaken);
  await expect(username(page)).toHaveAccessibleDescription('');
  await email(page).fill('other@example.com');
  await expect(page.getByText(emailTaken)).toHaveCount(0);
});

test('[002-AC16] a taken name and a site address are said under the name', async ({ page, request }) => {
  const taken = await createAccount(request);
  await page.goto('/register');

  for (const name of [taken.username.toUpperCase(), 'explore']) {
    await fill(page, { ...newAccount(), username: name });
    await expect(username(page)).toHaveAccessibleDescription(usernameTaken);
  }
});

test('[002-AC17] both errors are shown at once', async ({ page, request }) => {
  const taken = await createAccount(request);
  await page.goto('/register');

  await fill(page, { email: taken.email, username: taken.username, password });

  await expect(email(page)).toHaveAccessibleDescription(emailTaken);
  await expect(username(page)).toHaveAccessibleDescription(usernameTaken);
});

test('[002-AC20] the language and theme of the guest move to the account', async ({ page }) => {
  await page.goto('/register');
  await page.getByRole('button', { name: 'Language' }).click();
  await page.getByRole('menuitemradio', { name: 'Русский' }).click();
  await page.getByRole('button', { name: 'Тема' }).click();
  await page.getByRole('menuitemradio', { name: 'Тёмная' }).click();
  const name = uniqueName();

  await page.getByLabel('Эл. почта').fill(`${name}@example.com`);
  await page.getByLabel('Имя пользователя').fill(name);
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();

  await expect(page).toHaveURL('/');
  expect(await savedAccount(page)).toEqual({ username: name, locale: 'ru', theme: 'dark' });
});
