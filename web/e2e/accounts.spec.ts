import { caption, choose, createButton, createWindow, inWindow, picture, toCaption } from './create-window';
import { expect, password, prefer, test, webUrl, type Locator, type Page } from './fixtures';
import { png } from './pictures';
import { otherPerson } from './reactions';

const more = (page: Page) => page.getByRole('button', { name: /^(More|Ещё)$/ });
const windowOf = (page: Page) => page.getByRole('dialog', { name: /^(Switch accounts|Переключение между аккаунтами)$/ });

async function openSwitch(page: Page) {
  await more(page).click();
  await page.getByRole('menuitem', { name: /^(Switch accounts|Переключение между аккаунтами)$/ }).click();
  await expect(windowOf(page)).toBeVisible();
}

async function sendLogin(page: Page, login: string, pass = password) {
  await openSwitch(page);
  await expect(windowOf(page).getByLabel('Password', { exact: true })).toHaveCount(0);
  await windowOf(page).getByRole('button', { name: 'Add account', exact: true }).click();
  const form = windowOf(page).locator('form');
  await expect(form.getByRole('button', { name: 'Log in', exact: true })).toHaveAttribute('type', 'submit');
  await form.getByLabel('Username or email').fill(login);
  await form.getByLabel('Password', { exact: true }).fill(pass);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
}

// The address is the same before and after, so only the load of the new page says that the account has changed.
async function untilNewPage(page: Page, act: () => Promise<void>) {
  const loaded = page.waitForEvent('load');
  await act();
  await loaded;
}

const addAccount = (page: Page, login: string) => untilNewPage(page, () => sendLogin(page, login));

const held = async (page: Page) => (await (await page.request.get(`${webUrl}/api/auth/accounts`)).json()) as { accounts: { username: string; current: boolean }[] };

test('[040-AC13] a correct login and password open that account and keep the previous in the list', async ({ page, account, playwright }) => {
  const other = await otherPerson(playwright);
  await page.goto('/');
  await addAccount(page, other.username);
  await expect(page).toHaveURL('/');
  await page.goto('/profile');
  await expect(page.getByRole('main').getByText(other.username, { exact: true })).toBeVisible();

  await openSwitch(page);
  await expect(windowOf(page).getByRole('button', { name: other.username })).toHaveAttribute('aria-current', 'true');
  await expect(windowOf(page).getByRole('button', { name: account!.username })).toBeVisible();
});

test('[040-AC14] a wrong password leaves the open account and shows the login refusal', async ({ page, account, playwright }) => {
  const other = await otherPerson(playwright);
  await page.goto('/');
  await sendLogin(page, other.username, 'not the password');
  await expect(windowOf(page).getByRole('alert')).toContainText('Incorrect username, email or password');
  await page.keyboard.press('Escape');
  await page.goto('/profile');
  await expect(page.getByRole('main').getByText(account!.username, { exact: true })).toBeVisible();
});

test('[040-AC15] another account opens its Home, with its language and theme', async ({ page, account, playwright }) => {
  const other = await otherPerson(playwright);
  await prefer(other.request, { locale: 'ru', theme: 'dark' });
  await page.goto('/');
  await addAccount(page, other.username);
  await expect(page).toHaveURL('/');

  await openSwitch(page);
  await untilNewPage(page, () => windowOf(page).getByRole('button', { name: account!.username }).click());
  await expect(page).toHaveURL('/');

  await openSwitch(page);
  await untilNewPage(page, () => windowOf(page).getByRole('button', { name: other.username }).click());
  await expect(page).toHaveURL('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/profile');
  await expect(page.getByRole('main').getByText(other.username, { exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByText(account!.username, { exact: true })).toHaveCount(0);
});

test('[040-AC16] a switch the server refuses keeps the open account and asks for the password', async ({ page, account, playwright }) => {
  const other = await otherPerson(playwright);
  await page.goto('/');
  await addAccount(page, other.username);
  await expect(page).toHaveURL('/');
  await page.route('**/api/auth/switch', (route) => route.fulfill({ status: 404, json: { code: 'not_found', message: 'Not found' } }));

  await openSwitch(page);
  await windowOf(page).getByRole('button', { name: account!.username }).click();
  await expect(windowOf(page).getByText('Log in to this account again', { exact: true })).toBeVisible();
  await expect(windowOf(page).getByLabel('Password', { exact: true })).toBeVisible();
  await windowOf(page).getByRole('button', { name: 'Back', exact: true }).click();
  await expect(windowOf(page).getByRole('button', { name: other.username })).toHaveAttribute('aria-current', 'true');
  expect((await held(page)).accounts.find(({ current }) => current)?.username).toBe(other.username);
  await expect(windowOf(page).getByRole('button', { name: 'Add account', exact: true })).toBeVisible();
  await expect(windowOf(page).getByLabel('Password', { exact: true })).toHaveCount(0);
});

test('[040-AC17] another open tab goes to Home of the new account', async ({ page, context, playwright }) => {
  const other = await otherPerson(playwright);
  await page.goto('/');
  await addAccount(page, other.username);
  await expect(page).toHaveURL('/');
  const tab = await context.newPage();
  await tab.goto('/search');

  await openSwitch(page);
  await windowOf(page).getByRole('button', { name: other.username }).waitFor();
  const names = (await held(page)).accounts.filter(({ current }) => !current);
  await windowOf(page).getByRole('button', { name: names[0]!.username }).click();
  await expect(page).toHaveURL('/');
  await expect(tab).toHaveURL('/');
  await tab.close();
});

test('[040-AC15] [040-AC17] after a switch both tabs publish from the new account', async ({ page, context, account, playwright }) => {
  const other = await otherPerson(playwright);
  await page.goto('/');
  await addAccount(page, other.username);
  const tab = await context.newPage();
  await tab.goto('/search');
  await openSwitch(page);
  await untilNewPage(page, () => windowOf(page).getByRole('button', { name: account!.username }).click());
  await expect(tab).toHaveURL('/');

  // no reload here: each tab publishes as the switch has left it
  for (const [n, open] of [page, tab].entries()) {
    await open.bringToFront();
    await createButton(open).click();
    await choose(open, [picture('a.png', png(100, 100))]);
    await toCaption(open);
    await caption(open).fill(`after the switch ${n}`);
    const answer = open.waitForResponse((response) => response.url().endsWith('/api/posts') && response.request().method() === 'POST');
    await inWindow(open, 'Share').click();
    expect((await answer).status()).toBe(201);
    await expect(createWindow(open)).toHaveCount(0);
  }

  const postsOf = async (username: string) => {
    await page.goto(`/${username}`);
    return page.getByRole('main').locator('a[href^="/p/"]');
  };
  await expect(await postsOf(account!.username)).toHaveCount(2);
  await expect(page.getByRole('main').getByText(account!.username, { exact: true })).toBeVisible();
  await postsOf(other.username);
  await expect(page.getByRole('main').getByText('No posts yet', { exact: true })).toBeVisible();
});

test('[040-AC18] Remove ends that session and takes the account out of the list', async ({ page, playwright }) => {
  const other = await otherPerson(playwright);
  await page.goto('/');
  await addAccount(page, other.username);
  await expect(page).toHaveURL('/');

  await openSwitch(page);
  const previous = (await held(page)).accounts.find(({ current }) => !current)!;
  await windowOf(page).getByRole('listitem').filter({ hasText: previous.username }).getByRole('button', { name: 'Remove' }).click();
  await expect(windowOf(page).getByRole('button', { name: previous.username })).toHaveCount(0);
  expect((await held(page)).accounts.map(({ username }) => username)).not.toContain(previous.username);
});

test('[040-AC19] Log out ends the sessions of this browser and shows login', async ({ page, context, playwright }) => {
  const other = await otherPerson(playwright);
  await page.goto('/');
  await addAccount(page, other.username);
  await expect(page).toHaveURL('/');

  await more(page).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
  expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain('session');
  expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain('others');
});

test('[040-AC20] a sixth account is refused, and the same account is not listed twice', async ({ page, playwright }) => {
  await page.goto('/');
  const names: string[] = [];
  for (let i = 0; i < 4; i++) {
    const extra = await otherPerson(playwright);
    names.push(extra.username);
    await addAccount(page, extra.username);
    await expect(page).toHaveURL('/');
  }

  const sixth = await otherPerson(playwright);
  await sendLogin(page, sixth.username);
  await expect(windowOf(page).getByRole('alert')).toContainText('You can keep up to 5 accounts');
  await page.keyboard.press('Escape');

  await addAccount(page, names[0]!);
  await expect(page).toHaveURL('/');
  const list = (await held(page)).accounts.map(({ username }) => username);
  expect(list.filter((name) => name === names[0])).toHaveLength(1);
  expect(list).toHaveLength(5);
});

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const tallEnough = async (locator: Locator, name: string) => {
  const box = await locator.boundingBox();
  expect(box!.height, name).toBeGreaterThanOrEqual(44);
};
const focusShown = async (page: Page) => {
  const shown = await page.evaluate(() => {
    const el = document.activeElement;
    if (!(el instanceof HTMLElement) || el === document.body) return false;
    const style = getComputedStyle(el);
    const ring = style.boxShadow !== 'none' || (style.outlineStyle !== 'none' && style.outlineWidth !== '0px');
    return el.matches(':focus-visible') && (ring || style.backgroundColor !== 'rgba(0, 0, 0, 0)');
  });
  expect(shown).toBe(true);
};
const ready = async (page: Page, path: string) => {
  const account = page.waitForResponse('**/api/account');
  await page.goto(path);
  await account;
  await expect(page.locator('.splash')).toHaveCount(0);
};

test('[040-AC22] the accounts window starts with the list, Add account opens the fields, Back returns', async ({ page }) => {
  await ready(page, '/');
  await openSwitch(page);
  await expect(windowOf(page).getByRole('button', { name: 'Add account', exact: true })).toBeVisible();
  await expect(windowOf(page).getByLabel('Username or email')).toHaveCount(0);
  await windowOf(page).getByRole('button', { name: 'Add account', exact: true }).click();
  await expect(windowOf(page).getByLabel('Username or email')).toBeVisible();
  await windowOf(page).getByRole('button', { name: 'Back', exact: true }).click();
  await expect(windowOf(page).getByRole('button', { name: 'Add account', exact: true })).toBeVisible();
  await expect(windowOf(page).getByLabel('Username or email')).toHaveCount(0);
});

test('[040-AC22] while login is sent the accounts window stays open', async ({ page, playwright }) => {
  const other = await otherPerson(playwright);
  await ready(page, '/');
  await openSwitch(page);
  await windowOf(page).getByRole('button', { name: 'Add account', exact: true }).click();
  let release = () => {};
  const heldLogin = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/auth/accounts', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await heldLogin;
    await route.continue();
  });
  await windowOf(page).getByLabel('Username or email').fill(other.username);
  await windowOf(page).getByLabel('Password', { exact: true }).fill(password);
  await windowOf(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(windowOf(page)).toBeVisible();
  release();
  await expect(page).toHaveURL('/');
});

test('[040-AC22] More, activity, the problem window and the accounts window fit from 360 to 1920', async ({ page }) => {
  for (const width of [360, 375, 1280, 1920]) {
    await page.setViewportSize({ width, height: 420 });
    await ready(page, '/');
    await more(page).click();
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    const menu = page.getByRole('menu');
    const inside = await menu.evaluate((node) => {
      const style = getComputedStyle(node);
      return {
        overflowY: style.overflowY,
        overflowX: style.overflowX,
        taller: node.scrollHeight > node.clientHeight,
        wide: node.scrollWidth - node.clientWidth,
      };
    });
    expect(inside.overflowY).toMatch(/auto|scroll/);
    expect(inside.overflowX).toMatch(/hidden|clip|auto|scroll/);
    expect(inside.taller).toBe(true);
    expect(inside.wide).toBeLessThanOrEqual(0);
    if (width < 768) {
      for (const name of ['Settings', 'Your activity', 'Saved', 'Switch appearance', 'Language', 'Report a problem', 'Switch accounts', 'Log out']) {
        await tallEnough(menu.getByRole('menuitem', { name, exact: true }), name);
      }
    }
    await page.keyboard.press('Escape');

    await page.goto('/settings/activity');
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    if (width < 768) {
      await tallEnough(page.getByRole('button', { name: 'Likes', exact: true }), 'Likes');
      await tallEnough(page.getByRole('button', { name: 'Comments', exact: true }), 'Comments');
    }

    await ready(page, '/');
    await more(page).click();
    await page.getByRole('menuitem', { name: 'Report a problem' }).click();
    const problem = page.getByRole('dialog', { name: 'Report a problem' });
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    if (width < 768) {
      await tallEnough(problem.getByRole('button', { name: 'Send', exact: true }), 'Send');
      await tallEnough(problem.getByRole('button', { name: 'Close', exact: true }), 'Close problem');
    }
    await page.keyboard.press('Escape');

    await openSwitch(page);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    if (width < 768) {
      await tallEnough(windowOf(page).getByRole('button', { name: 'Add account', exact: true }), 'Add account');
      await tallEnough(windowOf(page).getByRole('button', { name: 'Close', exact: true }), 'Close accounts');
    }
    await page.keyboard.press('Escape');
  }
});

test('[040-AC22] both languages and themes, Esc closes, focus returns', async ({ page }) => {
  for (const [locale, theme, moreName, switchName, addName, problemName, settingsName] of [
    ['en', 'light', 'More', 'Switch accounts', 'Add account', 'Report a problem', 'Settings'],
    ['ru', 'dark', 'Ещё', 'Переключение между аккаунтами', 'Добавить аккаунт', 'Сообщить о проблеме', 'Настройки'],
  ] as const) {
    await prefer(page.request, { locale, theme });
    await ready(page, '/');
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

    await page.getByRole('button', { name: moreName, exact: true }).focus();
    await focusShown(page);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: settingsName })).toBeFocused();
    await focusShown(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: moreName, exact: true })).toBeFocused();

    await page.getByRole('button', { name: moreName, exact: true }).click();
    await page.getByRole('menuitem', { name: switchName }).click();
    const dialog = page.getByRole('dialog', { name: switchName });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: addName, exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: addName, exact: true }).focus();
    await focusShown(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: moreName, exact: true })).toBeFocused();

    await page.getByRole('button', { name: moreName, exact: true }).click();
    await page.getByRole('menuitem', { name: problemName }).click();
    const problem = page.getByRole('dialog', { name: problemName });
    await expect(problem).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(problem).toHaveCount(0);
    await expect(page.getByRole('button', { name: moreName, exact: true })).toBeFocused();

    await page.goto('/settings/activity');
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.getByRole('button', { name: locale === 'en' ? 'Likes' : 'Лайки', exact: true }).focus();
    await focusShown(page);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  }
});


