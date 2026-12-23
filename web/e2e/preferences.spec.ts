import { createAccount, expect, password, test, webUrl } from './fixtures';

test.use({ guest: true });

const cookie = (name: string, value: string) => ({ name, value, url: webUrl });

test('[002-AC40] another device shows the language and theme of the account from the first paint', async ({ request, browser }) => {
  const account = await createAccount(request, { locale: 'ru', theme: 'dark' });
  // without JavaScript only what the server sent is on the screen
  const device = await browser.newContext({ javaScriptEnabled: false });
  await device.request.post(`${webUrl}/api/auth/login`, { data: { login: account.username, password } });
  // this browser last used something else
  await device.addCookies([cookie('locale', 'en'), cookie('theme', 'light')]);
  const page = await device.newPage();

  await page.goto(`${webUrl}/profile`);

  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('navigation').first().getByRole('link', { name: 'Профиль' })).toBeVisible();
  await device.close();
});

test('[002-AC41] login applies the language and theme of the account', async ({ page, context, request }) => {
  const account = await createAccount(request);
  await request.patch(`${webUrl}/api/account`, { data: { theme: 'dark' } });
  await context.addCookies([cookie('locale', 'ru'), cookie('theme', 'light')]);
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByLabel('Имя пользователя или эл. почта').fill(account.username);
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
