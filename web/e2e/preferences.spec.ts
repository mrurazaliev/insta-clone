import { chooseInMore, createAccount, expect, password, test, webUrl, type Page } from './fixtures';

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

test.describe('a person who is logged in', () => {
  test.use({ guest: false });

  const saved = async (page: Page) => (await page.request.get(`${webUrl}/api/account`)).json();
  const saveFailed = "Couldn't save. Try again.";

  test('[002-AC39] a choice changes the page at once and is saved in the account', async ({ page }) => {
    await page.goto('/reels');
    await page.evaluate(() => Object.assign(window, { notReloaded: true }));

    await chooseInMore(page, 'Dark');
    await chooseInMore(page, 'Русский');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect.poll(() => saved(page)).toMatchObject({ locale: 'ru', theme: 'dark' });
    expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true);
  });

  for (const [name, choice, attribute, before] of [
    ['language', 'Русский', 'lang', 'en'],
    ['theme', 'Dark', 'data-theme', 'device'],
  ] as const) {
    for (const [failure, abort] of [
      ['the server answers with an error', false],
      ['there is no internet', true],
    ] as const) {
      test(`[002-AC43] when ${failure}, the ${name} goes back and the person is told`, async ({ page }) => {
        await page.route('**/api/account', async (route) => {
          if (route.request().method() !== 'PATCH') return route.continue();
          return abort ? route.abort('internetdisconnected') : route.fulfill({ status: 500, body: 'Internal Server Error' });
        });
        await page.goto('/reels');

        // the menu stays open, the failure is said in it
        await page.getByRole('button', { name: 'More', exact: true }).click();
        await page.getByRole('menuitemradio', { name: choice, exact: true }).click();

        await expect(page.getByRole('alert').filter({ hasText: saveFailed })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute(attribute, before);
      });
    }
  }

  // Dark and Light are chosen one right after the other, while the server is slow
  async function chooseTwo(page: Page, lightIsSaved: boolean) {
    let answered = 0;
    await page.route('**/api/account', async (route) => {
      if (route.request().method() !== 'PATCH') return route.continue();
      const dark = route.request().postDataJSON().theme === 'dark';
      // the order of answers that is worst for each case
      const delay = dark ? 1000 : lightIsSaved ? 0 : 1500;
      await page.waitForTimeout(delay);
      await (!dark && lightIsSaved ? route.continue() : route.fulfill({ status: 500 }));
      answered += 1;
    });
    await page.goto('/reels');
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark', { timeout: 500 });
    await page.getByRole('menuitemradio', { name: 'Light' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light', { timeout: 500 });

    await expect.poll(() => answered).toBe(2);
    // the page gets the last answer
    await page.waitForTimeout(500);
  }

  test('[002-AC43] when two quick choices both fail, what the account holds comes back', async ({ page }) => {
    await chooseTwo(page, false);

    await expect(page.getByRole('alert').filter({ hasText: saveFailed })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'device');
  });

  test('[002-AC39] after two quick choices the page and the account hold the last one', async ({ page }) => {
    await chooseTwo(page, true);

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await saved(page)).toMatchObject({ theme: 'light' });
  });

  test('[002-AC32] a change of theme with an ended session leads to login and back', async ({ page, context, request }) => {
    await page.goto('/notifications');
    await expect(page.getByRole('main').getByRole('link')).toBeVisible();
    const { value } = (await context.cookies()).find((cookie) => cookie.name === 'session')!;
    await request.post(`${webUrl}/api/auth/logout`, { headers: { Cookie: `session=${value}` } });

    await chooseInMore(page, 'Dark');

    await expect(page).toHaveURL('/login?next=%2Fnotifications');
  });
});
