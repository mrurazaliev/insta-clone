import { chooseInMore, expect, pickInMore, prefer, test, webUrl, type Page } from './fixtures';

const logoutFailed = "Couldn't log out. Try again.";

const more = (page: Page, name = 'More') => page.getByRole('button', { name, exact: true });
const loginButton = (page: Page) => page.getByRole('button', { name: 'Log in' });

async function logOut(page: Page) {
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
}

async function box(page: Page, name = 'More') {
  return (await more(page, name).boundingBox())!;
}

test('[002-AC35] under 768 px the top bar has the name, notifications and «More»', async ({ page }) => {
  for (const width of [360, 767]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const top = page.getByRole('banner');

    await expect(top.getByText('Insta Clone')).toBeVisible();
    await expect(top.getByRole('link', { name: 'Notifications' })).toBeVisible();
    await expect(top.getByRole('button', { name: 'More', exact: true })).toBeVisible();
    // the other one is «Create post», since 005
    await expect(top.getByRole('button')).toHaveCount(2);
  }
});

async function expectMoreInColumn(page: Page, widths: readonly number[], labelled: boolean) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');

    await expect(more(page)).toHaveAttribute('title', 'More');
    if (labelled) await more(page).hover();
    const place = await box(page);
    expect(place.x).toBeLessThan(30);
    expect(place.y).toBeGreaterThan(680);
    const label = (await more(page).locator('span').boundingBox())!;
    expect(label.width > 1).toBe(labelled);
  }
}

test('[002-AC36] from 768 px «More» is an icon at the bottom of the left column', async ({ page }) => {
  await expectMoreInColumn(page, [768, 1920], false);
});

// since 032 while the mouse is on the menu
test('[002-AC37] in an open menu «More» has its label', async ({ page }) => {
  await expectMoreInColumn(page, [768, 1920], true);
});

// since 033 the name is not there, and the language and the theme have pages of their own
test('[040-AC1] «More» has the rows of the rules, without switching accounts yet', async ({ page }) => {
  for (const [language, button, rows] of [
    ['en', 'More', ['Settings', 'Your activity', 'Saved', 'Switch appearance', 'Language', 'Report a problem', 'Log out']],
    ['ru', 'Ещё', ['Настройки', 'Ваши действия', 'Сохранённое', 'Переключить режим', 'Язык', 'Сообщить о проблеме', 'Выйти']],
  ] as const) {
    await prefer(page.request, { locale: language });
    await page.goto('/');
    await more(page, button).click();
    await expect(page.getByRole('menu').getByRole('menuitem')).toHaveText([...rows]);
    await expect(page.getByRole('menuitem', { name: /Switch accounts|Переключение между аккаунтами/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
  }
});

test('[040-AC2] «Settings» opens the settings and closes «More»', async ({ page }) => {
  await page.goto('/');
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  await expect(page).toHaveURL('/settings');
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('[040-AC2] «Your activity» opens that page and closes «More»', async ({ page }) => {
  await page.goto('/');
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Your activity' }).click();
  await expect(page).toHaveURL('/settings/activity');
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('[002-AC38] [033-AC7] the menu shows the language, the theme and «Log out»', async ({ page }) => {
  for (const [language, button, logout, pages, back] of [
    ['en', 'More', 'Log out', { Language: ['English', 'Русский'], 'Switch appearance': ['Light', 'Dark', 'Device'] }, 'Back'],
    ['ru', 'Ещё', 'Выйти', { Язык: ['English', 'Русский'], 'Переключить режим': ['Светлая', 'Тёмная', 'Как на устройстве'] }, 'Назад'],
  ] as const) {
    await prefer(page.request, { locale: language });
    await page.goto('/');

    await more(page, button).click();

    const menu = page.getByRole('menu');
    await expect(menu.getByText(logout, { exact: true })).toBeVisible();
    for (const [row, options] of Object.entries(pages)) {
      await menu.getByRole('menuitem', { name: row }).click();
      for (const text of options) await expect(menu.getByText(text, { exact: true })).toBeVisible();
      await menu.getByRole('menuitem', { name: back }).click();
    }
    await page.keyboard.press('Escape');
  }
});

test('[002-AC28] «Log out» ends the session and shows the login screen', async ({ page, context }) => {
  await page.goto('/reels');

  await logOut(page);

  await expect(page).toHaveURL('/login');
  await expect(loginButton(page)).toBeVisible();
  expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain('session');
  expect((await page.request.get(`${webUrl}/api/account`)).status()).toBe(401);
});

test('[002-AC31] «Back» after logout shows the login screen, not the section', async ({ page }) => {
  await page.goto('/reels');
  await logOut(page);
  await expect(page).toHaveURL('/login');

  await page.goBack();

  await expect(loginButton(page)).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

// Chromium here keeps no pages in memory for «Back», so the event of such a page is sent by hand.
test('[002-AC31] a page brought back from the memory of the browser is loaded anew', async ({ page, context }) => {
  await page.goto('/reels');
  await expect(more(page)).toBeVisible();
  // the listener is added by the scripts of the page
  await page.waitForLoadState('networkidle');
  await context.clearCookies();

  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));

  await expect(loginButton(page)).toBeVisible();
});

for (const [name, kind] of [
  ['there is no internet', 'abort'],
  ['the server answers with an error', 'error'],
  ['there are too many requests', 'limit'],
  ['the server is silent for 10 seconds', 'silence'],
] as const) {
  test(`[002-AC34] when ${name}, the person is told and stays logged in`, async ({ page }) => {
    await page.route('**/api/auth/logout', async (route) => {
      if (kind === 'abort') await route.abort('internetdisconnected');
      if (kind === 'error') await route.fulfill({ status: 500, body: 'Internal Server Error' });
      if (kind === 'limit') await route.fulfill({ status: 429, json: { code: 'too_many_requests' } });
    });
    await page.goto('/reels');

    await logOut(page);

    await expect(page.getByRole('alert').filter({ hasText: logoutFailed })).toBeVisible({ timeout: 13_000 });
    await page.keyboard.press('Escape');
    await page.getByRole('navigation').getByRole('link', { name: 'Search' }).click();
    await expect(page).toHaveURL('/search');
  });
}

test('[002-AC34] the message stays when a theme chosen before is saved after it', async ({ page }) => {
  let saved = 0;
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 500 }));
  await page.route('**/api/account', async (route) => {
    if (route.request().method() !== 'PATCH') return route.continue();
    await page.waitForTimeout(1500);
    await route.continue();
    saved += 1;
  });
  await page.goto('/reels');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await pickInMore(page, 'Dark');
  await pickInMore(page, 'Light');
  await page.getByRole('menuitem', { name: 'Back' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  const message = page.getByRole('alert').filter({ hasText: logoutFailed });
  await expect(message).toBeVisible();

  await expect.poll(() => saved).toBe(2);

  await expect(message).toBeVisible();
});

test('[002-AC66] logout with a session that already ended shows login without an error', async ({ page, context, request }) => {
  await page.goto('/notifications');
  await expect(page.getByRole('main').getByRole('link')).toBeVisible();
  const { value } = (await context.cookies()).find((cookie) => cookie.name === 'session')!;
  await request.post(`${webUrl}/api/auth/logout`, { headers: { Cookie: `session=${value}` } });

  await logOut(page);

  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('alert').filter({ hasText: /.+/ })).toHaveCount(0);
});

test('[002-AC42] after logout the language and theme stay', async ({ page }) => {
  await page.goto('/');
  await chooseInMore(page, 'Dark');
  await chooseInMore(page, 'Русский');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');

  await more(page, 'Ещё').click();
  await page.getByRole('menuitem', { name: 'Выйти' }).click();

  await expect(page).toHaveURL('/login');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Войти' })).toBeVisible();
});
