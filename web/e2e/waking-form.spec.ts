import { createAccount, expect, newAccount, password, test, type Page } from './fixtures';
import { openAsking, sleepingServer, wakingText } from './sleeping-server';

test.use({ guest: true });
test.describe.configure({ mode: 'parallel' });

const sendFailed = "Couldn't send. Check your connection and try again.";
const connectionLost = "Connection lost. Try again when you're back online.";
const seconds = 1000;

const waking = (page: Page) => page.getByText(wakingText, { exact: true });
const passwordField = (page: Page) => page.getByLabel('Password', { exact: true });
const tryAgain = (page: Page) => page.getByRole('button', { name: 'Try again' });

const forms = [
  { path: '/login', post: 'POST /api/auth/login', button: 'Log in', other: 'Sign up' },
  { path: '/register', post: 'POST /api/auth/register', button: 'Sign up', other: 'Log in' },
] as const;

type Form = (typeof forms)[number];

// what a person types into the form so that the server accepts it
async function goodFields(page: Page, { path }: Form): Promise<Record<string, string>> {
  if (path === '/register') {
    const { email, username } = newAccount();
    return { Email: email, Username: username, Password: password };
  }
  const { username } = await createAccount(page.request);
  await page.context().clearCookies();
  return { 'Username or email': username, Password: password };
}

async function fill(page: Page, fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value);
}

async function expectKept(page: Page, fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) await expect(page.getByLabel(label, { exact: true })).toHaveValue(value);
}

// the passwords of the forms that were really sent
function sentPasswords(page: Page) {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST') sent.push(request.postDataJSON().password);
  });
  return sent;
}

test.beforeEach(({ page }) => page.clock.install());

for (const form of forms) {
  const submit = (page: Page) => page.getByRole('button', { name: form.button, exact: true });

  // the form is filled in and sent while the server is asleep
  async function sendToSleeping(page: Page) {
    const fields = await goodFields(page, form);
    const server = await sleepingServer(page);
    await openAsking(page, form.path);
    await fill(page, fields);
    await submit(page).click();
    await expect(submit(page)).toBeDisabled();
    return { server, fields };
  }

  test(`[003-AC10] ${form.path} asks the server as soon as it opens`, async ({ page }) => {
    const server = await sleepingServer(page);

    await page.goto(form.path);

    await expect.poll(() => server.count('GET /api/account')).toBeGreaterThan(0);
  });

  test(`[003-AC12] [003-AC13] ${form.path} says above the button that the server is waking up, until it answers`, async ({ page }) => {
    const fields = await goodFields(page, form);
    const server = await sleepingServer(page);
    await openAsking(page, form.path);
    await expect(waking(page)).toBeHidden();

    await page.clock.fastForward(5 * seconds);

    await expect(waking(page)).toBeVisible();
    const message = (await waking(page).boundingBox())!;
    expect(message.y).toBeGreaterThan((await passwordField(page).boundingBox())!.y);
    expect(message.y).toBeLessThan((await submit(page).boundingBox())!.y);
    await fill(page, fields);
    await expectKept(page, fields);

    await server.wake();

    await expect(waking(page)).toBeHidden();
    await expect(page).toHaveURL(form.path);
    await expectKept(page, fields);
  });

  test(`[003-AC13] ${form.path} opens Home when the server that woke up knows the person`, async ({ page }) => {
    // the site whose server cannot check the session
    const cutOff = 'http://localhost:3101';
    await page.route('**/api/account', (route) => route.fulfill({ json: { username: 'anna', locale: 'en', theme: 'device' } }));
    const server = await sleepingServer(page);
    await page.context().addCookies([{ name: 'session', value: 'abc', url: cutOff }]);
    await openAsking(page, `${cutOff}${form.path}`);
    await page.clock.fastForward(5 * seconds);
    await expect(waking(page)).toBeVisible();

    await server.wake();

    await expect(page).toHaveURL(`${cutOff}/`);
  });

  test(`[003-AC14] ${form.path} stops saying it after 90 seconds`, async ({ page }) => {
    await sleepingServer(page, 'refusal');
    await openAsking(page, form.path);
    await page.clock.fastForward(5 * seconds);
    await expect(waking(page)).toBeVisible();
    await page.clock.fastForward(75 * seconds);
    // time for a mistake to show itself
    await page.waitForTimeout(500);
    await expect(waking(page)).toBeVisible();

    await page.clock.fastForward(10 * seconds);

    await expect(waking(page)).toBeHidden();
    await expect(submit(page)).toBeEnabled();
    await expect(page.getByText(sendFailed)).toHaveCount(0);
  });

  test(`[003-AC16] ${form.path} waits for the server and sends once what was in the fields at the click`, async ({ page }) => {
    const sent = sentPasswords(page);
    const { server } = await sendToSleeping(page);
    await page.clock.fastForward(5 * seconds);
    await expect(waking(page)).toBeVisible();
    await passwordField(page).fill('typed after the click');
    await passwordField(page).press('Enter');
    expect(server.count(form.post)).toBe(0);

    await server.wake();

    await expect(page).toHaveURL('/');
    expect(sent).toEqual([password]);
  });

  test(`[003-AC16] ${form.path} waits in a tab that was open for 20 minutes too`, async ({ page }) => {
    const fields = await goodFields(page, form);
    const server = await sleepingServer(page);
    await server.wake();
    await openAsking(page, form.path);
    await fill(page, fields);
    server.fallAsleep();
    await page.clock.fastForward(20 * 60 * seconds);

    await submit(page).click();
    await expect.poll(() => server.count('GET /api/health')).toBeGreaterThan(0);
    await page.clock.fastForward(5 * seconds);
    await expect(waking(page)).toBeVisible();
    expect(server.count(form.post)).toBe(0);
    await server.wake();

    await expect(page).toHaveURL('/');
    expect(server.count(form.post)).toBe(1);
  });

  test(`[003-AC16] a form of ${form.path} is not sent after the screen was left`, async ({ page }) => {
    const { server } = await sendToSleeping(page);

    await page.getByRole('link', { name: form.other }).click();
    await expect(page.getByRole('button', { name: form.other, exact: true })).toBeVisible();
    await server.wake();
    await page.clock.fastForward(10 * seconds);
    // time for a mistake to show itself
    await page.waitForTimeout(500);

    expect(server.count(form.post)).toBe(0);
  });

  test(`[003-AC17] ${form.path} gives up 90 seconds after the click and does not send the form later`, async ({ page }) => {
    const { server, fields } = await sendToSleeping(page);
    await page.clock.fastForward(80 * seconds);
    await page.waitForTimeout(500);
    await expect(waking(page)).toBeVisible();

    await page.clock.fastForward(10 * seconds);

    await expect(page.getByRole('alert').filter({ hasText: sendFailed })).toBeVisible();
    await expect(tryAgain(page)).toBeVisible();
    await expect(waking(page)).toBeHidden();
    await expectKept(page, fields);
    await server.wake();
    await page.clock.fastForward(10 * seconds);
    await page.waitForTimeout(500);
    expect(server.count(form.post)).toBe(0);
  });

  test(`[003-AC40] [003-AC42] ${form.path} says that the connection was lost, and sends nothing by itself`, async ({ page, context }) => {
    const { server, fields } = await sendToSleeping(page);
    await page.clock.fastForward(5 * seconds);
    await expect(waking(page)).toBeVisible();

    await context.setOffline(true);

    await expect(page.getByRole('alert').filter({ hasText: connectionLost })).toBeVisible();
    await expect(tryAgain(page)).toBeVisible();
    await expect(waking(page)).toBeHidden();
    await expectKept(page, fields);

    await server.wake();
    await context.setOffline(false);
    await page.clock.fastForward(10 * seconds);
    await page.waitForTimeout(500);
    expect(server.count(form.post)).toBe(0);

    await tryAgain(page).click();
    await expect(page).toHaveURL('/');
    expect(server.count(form.post)).toBe(1);
  });
}
