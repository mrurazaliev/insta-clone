import { lowContrast } from './contrast';
import { createAccount, expect, filesUrl, password, test, uniqueName, type APIRequestContext, type Page } from './fixtures';
import { openAsking, sleepingServer, wakingText } from './sleeping-server';

const fresh = 'a brand new one';
const emailField = (page: Page) => page.getByLabel('Email', { exact: true });
const newPassword = (page: Page) => page.getByLabel('New password', { exact: true });
// Next.js has an alert of its own beside the page
const problem = (page: Page) => page.getByRole('main').getByRole('alert');
const letterSent = 'If this account exists, an email will arrive in a few minutes. Check your spam folder too.';

// the link in the last letter to this address (backend/test/e2eServer.ts keeps the letters)
async function linkFor(request: APIRequestContext, email: string) {
  let link = '';
  await expect
    .poll(async () => (link = /^http\S+$/m.exec(await (await request.get(`${filesUrl}/files/letters/${email}`)).text())?.[0] ?? ''))
    .toContain('/reset/new#');
  return link;
}

async function askLetter(page: Page, email: string) {
  await page.goto('/reset');
  await emailField(page).fill(email);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: letterSent })).toBeVisible();
}

test.describe('a guest', () => {
  test.use({ guest: true });

  test('[043-AC1] [043-AC2] [043-AC8] [043-AC9] from «Forgot password?» to a login with the new one', async ({ page, playwright }) => {
    const elsewhere = await playwright.request.newContext();
    const account = await createAccount(elsewhere);
    const asked: string[] = [];
    // the test is told the whole address of a page; the server gets it without the part after #
    page.on('request', (request) => asked.push(request.url().split('#')[0]!, JSON.stringify(request.headers())));

    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page).toHaveURL('/reset');
    await emailField(page).fill(account.email);
    await page.keyboard.press('Enter');
    await expect(page.getByText(letterSent)).toBeVisible();

    const link = await linkFor(elsewhere, account.email);
    const secret = link.split('#')[1]!;
    await page.goto(link);
    await newPassword(page).fill(fresh);
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL('/login?changed=password');
    await expect(page.getByText('Password changed. Log in with your new password.')).toBeVisible();
    await page.getByLabel('Username or email').fill(account.username);
    await page.getByLabel('Password', { exact: true }).fill(fresh);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/');

    expect(asked.length).toBeGreaterThan(10);
    expect(asked.filter((text) => text.includes(secret))).toEqual([]);
    await elsewhere.dispose();
  });

  test('[043-AC3] an email without an account gets the same words', async ({ page }) => {
    await askLetter(page, `${uniqueName()}@example.com`);
  });

  test('[043-AC4] the fourth letter in an hour is refused, and the email stays in the field', async ({ page }) => {
    const email = `${uniqueName()}@example.com`;
    for (let i = 0; i < 3; i++) await askLetter(page, email);

    await page.goto('/reset');
    await emailField(page).fill(email);
    await page.getByRole('button', { name: 'Send email' }).click();

    await expect(problem(page)).toContainText('Too many attempts. Try again in 60 min.');
    await expect(emailField(page)).toHaveValue(email);
  });

  test('[043-AC5] with the mail off the form says so', async ({ page }) => {
    await page.route('**/api/auth/reset', (route) => route.fulfill({ status: 503, json: { code: 'mail_off', message: 'off' } }));
    await page.goto('/reset');
    await emailField(page).fill('anna@example.com');
    await page.getByRole('button', { name: 'Send email' }).click();

    await expect(problem(page)).toContainText('Emails are not being sent right now. Try again later.');
  });

  test('[043-AC1] what is not an email is said under the field', async ({ page }) => {
    await page.goto('/reset');
    await page.getByRole('button', { name: 'Send email' }).click();
    await expect(page.getByText('Fill in this field')).toBeVisible();
    await emailField(page).fill('anna');
    await expect(page.getByText('Fill in this field')).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.getByText('Enter an email like name@example.com')).toBeVisible();
  });

  for (const [name, address] of [['a made-up link', `/reset/new#${'x'.repeat(43)}`], ['no secret at all', '/reset/new']] as const) {
    test(`[043-AC11] ${name}: the page says so and leads to a new letter`, async ({ page }) => {
      await page.goto(address);
      await newPassword(page).fill(fresh);
      await page.getByRole('button', { name: 'Save password' }).click();

      await expect(problem(page)).toContainText('This link does not work: it has expired or was already used.');
      await page.getByRole('link', { name: 'Get a new email' }).click();
      await expect(page).toHaveURL('/reset');
    });
  }

  test('[043-AC12] a short password is said under the field, then the same link works', async ({ page, playwright }) => {
    const elsewhere = await playwright.request.newContext();
    const { email } = await createAccount(elsewhere);
    await askLetter(page, email);
    await page.goto(await linkFor(elsewhere, email));

    await newPassword(page).fill('1234567');
    await page.keyboard.press('Enter');
    await expect(page.getByText('At least 8 characters')).toBeVisible();
    await newPassword(page).fill('12345678');
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL('/login?changed=password');
    await elsewhere.dispose();
  });

  for (const [path, field, value, button] of [
    ['/reset', 'Email', 'anna@example.com', 'Send email'],
    ['/reset/new', 'New password', fresh, 'Save password'],
  ] as const) {
    test(`[043-AC15] ${path} waits for a sleeping server and is sent once`, async ({ page }) => {
      await page.clock.install();
      const sent: string[] = [];
      page.on('request', (request) => request.method() === 'POST' && sent.push(request.url()));
      const server = await sleepingServer(page);
      await openAsking(page, path);
      await page.getByLabel(field, { exact: true }).fill(value);
      await page.getByRole('button', { name: button }).click();
      await page.clock.fastForward(5_000);
      await expect(page.getByText(wakingText, { exact: true })).toBeVisible();
      expect(sent).toEqual([]);

      await server.wake();
      // a request that had no answer is asked again after 10 seconds and a pause of 2
      await page.clock.fastForward(12_000);

      await expect(page.getByText(path === '/reset' ? letterSent : 'This link does not work')).toBeVisible();
      expect(sent).toHaveLength(1);
    });
  }

  const words = { en: ['Reset password', 'Send email', 'New password', 'Save password'], ru: ['Сброс пароля', 'Отправить письмо', 'Новый пароль', 'Сохранить пароль'] };

  for (const locale of ['en', 'ru'] as const) {
    test(`[043-AC15] both pages at every width and in both themes (${locale})`, async ({ page, context, baseURL }, info) => {
      const [title, send, field, save] = words[locale];
      for (const theme of ['light', 'dark']) {
        await context.addCookies([{ name: 'locale', value: locale, url: baseURL! }, { name: 'theme', value: theme, url: baseURL! }]);
        for (const [path, button] of [['/reset', send], ['/reset/new', save]] as const) {
          await page.goto(path);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
          if (path === '/reset/new') {
            await page.getByLabel(field!, { exact: true }).fill(fresh);
            await page.getByRole('button', { name: button, exact: true }).click();
            await expect(problem(page)).toBeVisible();
          }
          for (const width of [360, 414, 768, 1280, 1920]) {
            await page.setViewportSize({ width, height: 700 });
            const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            expect(sideways, `${path} ${width}`).toBe(0);
            const box = await page.getByRole('button', { name: button, exact: true }).boundingBox();
            expect(box!.height, `${path} ${width}`).toBeGreaterThanOrEqual(44);
          }
          await page.setViewportSize({ width: 360, height: 700 });
          expect(await lowContrast(page), `${path} ${theme}`).toEqual([]);
          await page.screenshot({ path: info.outputPath(`${path.slice(1).replace('/', '-')}-${theme}.png`) });
        }
      }
    });
  }
});

test('[043-AC15] [043-AC9] a person who is logged in opens both pages, and then the login', async ({ page, account }) => {
  await askLetter(page, account!.email);
  await page.goto(await linkFor(page.request, account!.email));
  await expect(newPassword(page)).toBeVisible();
  // the answer about the visitor has come, and the page is still here
  await expect(page).toHaveURL(/\/reset\/new#/);

  await newPassword(page).fill(fresh);
  await page.keyboard.press('Enter');

  // this browser was logged in with the old password, and its session has ended
  await expect(page).toHaveURL('/login?changed=password');
  await page.getByLabel('Username or email').fill(account!.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.keyboard.press('Enter');
  await expect(problem(page)).toContainText('Incorrect username, email or password');
});
