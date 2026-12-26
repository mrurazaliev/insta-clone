import { expect, test, type Page } from './fixtures';

test.use({ guest: true });

const password = (page: Page) => page.getByLabel('Password', { exact: true });

async function choose(page: Page, button: string, item: string) {
  await page.getByRole('button', { name: button }).click();
  await page.getByRole('menuitemradio', { name: item }).click();
}

test('[002-AC7] the links under the forms lead to each other and keep the wanted section', async ({ page }) => {
  await page.goto('/login?next=/reels');
  await page.getByRole('link', { name: 'Sign up' }).click();

  await expect(page.getByRole('button', { name: 'Sign up' })).toBeVisible();
  await expect(page).toHaveURL('/register?next=%2Freels');

  await page.getByRole('link', { name: 'Log in' }).click();

  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
  await expect(page).toHaveURL('/login?next=%2Freels');
});

for (const address of ['/login', '/register']) {
  test(`[002-AC8] ${address} is called «Insta Clone» and never «Instagram»`, async ({ page }) => {
    await page.goto(address);

    await expect(page).toHaveTitle('Insta Clone');
    // the opening screen has the name too, and it can still be there
    await expect(page.getByRole('main').getByText('Insta Clone', { exact: true })).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Instagram');
    await expect(page.getByLabel(/Instagram/)).toHaveCount(0);
    await expect(page.getByTitle(/Instagram/)).toHaveCount(0);
  });
}

test('[002-AC9] a change of language and theme keeps what is typed', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Email').fill('anna@example.com');
  await page.getByLabel('Username').fill('anna');
  await password(page).fill('secret pass');

  await choose(page, 'Language', 'Русский');
  await choose(page, 'Тема', 'Тёмная');

  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByLabel('Эл. почта')).toHaveValue('anna@example.com');
  await expect(page.getByLabel('Имя пользователя')).toHaveValue('anna');
  await expect(page.getByLabel('Пароль', { exact: true })).toHaveValue('secret pass');
});

test('[002-AC25] the button in the password field shows and hides it', async ({ page }) => {
  await page.goto('/login');
  await password(page).fill('secret pass');
  await expect(password(page)).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password(page)).toHaveAttribute('type', 'text');

  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password(page)).toHaveAttribute('type', 'password');
});

const screens = [
  { language: 'en', login: ['Username or email', 'Password', 'Log in', "Don't have an account?", 'Sign up'], register: ['Email', 'Username', 'Password', 'Sign up', 'Have an account?', 'Log in'] },
  { language: 'ru', login: ['Имя пользователя или эл. почта', 'Пароль', 'Войти', 'Ещё нет аккаунта?', 'Зарегистрироваться'], register: ['Эл. почта', 'Имя пользователя', 'Пароль', 'Зарегистрироваться', 'Уже есть аккаунт?', 'Войти'] },
];

for (const screen of screens) {
  test(`[002-AC71] login and registration in ${screen.language}`, async ({ page, context }) => {
    await context.addCookies([{ name: 'locale', value: screen.language, url: 'http://localhost:3100' }]);

    for (const name of ['login', 'register'] as const) {
      await page.goto(`/${name}`);
      for (const text of screen[name]) await expect(page.getByText(text).first()).toBeVisible();
    }
  });
}

test('[002-AC72] without internet the message has no «Try again»', async ({ page, context }) => {
  for (const address of ['/login', '/register']) {
    await page.goto(address);
    await context.setOffline(true);

    const banner = page.getByRole('alert').filter({ hasText: 'No internet connection' });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('button')).toHaveCount(0);

    await context.setOffline(false);
  }
});
