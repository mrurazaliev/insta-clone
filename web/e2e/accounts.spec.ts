import { expect, password, prefer, test, webUrl, type Page } from './fixtures';
import { otherPerson } from './reactions';

const more = (page: Page) => page.getByRole('button', { name: /^(More|Ещё)$/ });
const windowOf = (page: Page) => page.getByRole('dialog', { name: /^(Switch accounts|Переключение между аккаунтами)$/ });

async function openSwitch(page: Page) {
  await more(page).click();
  await page.getByRole('menuitem', { name: /^(Switch accounts|Переключение между аккаунтами)$/ }).click();
  await expect(windowOf(page)).toBeVisible();
}

async function addAccount(page: Page, login: string, pass = password) {
  await openSwitch(page);
  const form = windowOf(page).locator('form');
  await expect(form.getByRole('button', { name: 'Log in', exact: true })).toHaveAttribute('type', 'submit');
  await form.getByLabel('Username or email').fill(login);
  await form.getByLabel('Password', { exact: true }).fill(pass);
  await form.getByRole('button', { name: 'Log in', exact: true }).click();
}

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
  await addAccount(page, other.username, 'not the password');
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
  await windowOf(page).getByRole('button', { name: account!.username }).click();
  await expect(page).toHaveURL('/');

  await openSwitch(page);
  await windowOf(page).getByRole('button', { name: other.username }).click();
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
  await expect(windowOf(page).getByRole('button', { name: other.username })).toHaveAttribute('aria-current', 'true');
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
  await addAccount(page, sixth.username);
  await expect(windowOf(page).getByRole('alert')).toContainText('You can keep up to 5 accounts');
  await page.keyboard.press('Escape');

  await addAccount(page, names[0]!);
  await expect(page).toHaveURL('/');
  const list = (await held(page)).accounts.map(({ username }) => username);
  expect(list.filter((name) => name === names[0])).toHaveLength(1);
  expect(list).toHaveLength(5);
});
