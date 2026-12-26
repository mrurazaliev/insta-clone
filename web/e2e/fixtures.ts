import { randomBytes } from 'node:crypto';
import { test as base, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';

export * from '@playwright/test';

export const webUrl = 'http://localhost:3100';
export const password = 'correct horse';
// the same as in playwright.config.ts
export const siteKey = 'the-key-of-the-test-site';
// the storage of the tests, in the memory of the test server (backend/test/e2eServer.ts)
export const filesUrl = 'http://127.0.0.1:4102';

export const uniqueName = () => 'e' + randomBytes(6).toString('hex');
// believed by the test server only (TRUST_PROXY=1), so every test has its own limits
export const visitorAddress = () => `10.${[...randomBytes(3)].join('.')}`;

export function newAccount(changes: Partial<Record<'email' | 'username' | 'locale' | 'theme', string>> = {}) {
  const username = uniqueName();
  return { email: `${username}@example.com`, username, password, locale: 'en', theme: 'device', ...changes };
}

// makes an account; its session and cookies stay with whoever asked
export async function createAccount(request: APIRequestContext, changes: Parameters<typeof newAccount>[0] = {}) {
  const account = newAccount(changes);
  const res = await request.post(`${webUrl}/api/auth/register`, { data: account });
  if (res.status() !== 201) throw new Error(`registration answered ${res.status()}`);
  return account;
}

// the browser of this context gets logged in
export const signUp = (context: BrowserContext, changes: Parameters<typeof newAccount>[0] = {}) =>
  createAccount(context.request, changes);

// changes the language or theme of the account, and with them the cookies
export async function prefer(request: APIRequestContext, change: { locale?: string; theme?: string }) {
  const res = await request.patch(`${webUrl}/api/account`, { data: change });
  if (res.status() !== 200) throw new Error(`saving answered ${res.status()}`);
}

type Fixtures = {
  // test.use({ guest: true }) for tests that start without an account
  guest: boolean;
  account: ReturnType<typeof newAccount> | null;
};

export const test = base.extend<Fixtures>({
  guest: [false, { option: true }],
  extraHTTPHeaders: async ({}, provide) => provide({ 'X-Forwarded-For': visitorAddress() }),
  account: [async ({ context, guest }, provide) => provide(guest ? null : await signUp(context)), { auto: true }],
});

// picks a language or theme in the open menu «More»; each stands on its own page there
export async function pickInMore(page: Page, choice: string) {
  const option = page.getByRole('menuitemradio', { name: choice, exact: true });
  const back = page.getByRole('menuitem', { name: /^(Back|Назад)$/ });
  if (!(await option.isVisible())) {
    if (await back.isVisible()) await back.click();
    const row = /^(English|Русский)$/.test(choice) ? /^(Language|Язык)$/ : /^(Switch appearance|Переключить режим)$/;
    await page.getByRole('menuitem', { name: row }).click();
  }
  await option.click();
}

// the same from a closed menu, which is closed again
export async function chooseInMore(page: Page, choice: string) {
  await page.getByRole('button', { name: /^(More|Ещё)$/ }).click();
  await pickInMore(page, choice);
  await page.keyboard.press('Escape');
}
