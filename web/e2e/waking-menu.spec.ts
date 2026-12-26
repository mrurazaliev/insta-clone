import { expect, test, webUrl, type Page } from './fixtures';
import { openAsking, sleepingServer, unanswered } from './sleeping-server';

test.describe.configure({ mode: 'parallel' });

const connectionLost = "Connection lost. Try again when you're back online.";
const seconds = 1000;

const menu = (page: Page) => page.getByRole('menu');
// a new language is on the screen at once, so the message can be in either
const waking = (page: Page) => menu(page).getByText(/^(The server is waking up\.|Сервер просыпается\.) /);
const alert = (page: Page, text: string) => menu(page).getByRole('alert').filter({ hasText: text });
const choose = (page: Page, name: string) => page.getByRole('menuitemradio', { name, exact: true }).click();
// asks the real server past the page, as if from another device
const saved = async (page: Page) => (await page.request.get(`${webUrl}/api/account`)).json();

const actions = [
  {
    name: 'the language',
    act: (page: Page) => choose(page, 'Русский'),
    request: 'PATCH /api/account',
    error: "Couldn't save. Try again.",
    done: async (page: Page) => {
      await expect.poll(() => saved(page)).toMatchObject({ locale: 'ru' });
      await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    },
  },
  {
    name: 'the theme',
    act: (page: Page) => choose(page, 'Dark'),
    request: 'PATCH /api/account',
    error: "Couldn't save. Try again.",
    done: async (page: Page) => {
      await expect.poll(() => saved(page)).toMatchObject({ theme: 'dark' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    },
  },
  {
    name: 'logout',
    // an impatient person presses twice
    act: async (page: Page) => {
      await page.getByRole('menuitem', { name: 'Log out' }).click();
      await page.getByRole('menuitem', { name: 'Log out' }).click();
    },
    request: 'POST /api/auth/logout',
    error: "Couldn't log out. Try again.",
    done: (page: Page) => expect(page).toHaveURL('/login'),
  },
];

// The menu of a page that was open for 20 minutes, while the server fell asleep.
async function openOldPage(page: Page) {
  const server = await sleepingServer(page);
  await server.wake();
  // the question about news every 3 seconds would show an awake server, and so would any late answer
  await page.route('**/api/chats/news', (route) => route.abort());
  const requests = unanswered(page);
  await openAsking(page, '/notifications');
  await expect(page.getByRole('main').getByRole('link')).toBeVisible();
  await expect.poll(() => requests.size).toBe(0);
  server.fallAsleep();
  await page.clock.fastForward(20 * 60 * seconds);
  await page.getByRole('button', { name: 'More', exact: true }).click();
  return server;
}

type Server = Awaited<ReturnType<typeof sleepingServer>>;

// the wait has started, so the time can be moved forward
async function actAndWait(server: Server, act: () => Promise<void>) {
  const before = server.count('GET /api/health');
  await act();
  await expect.poll(() => server.count('GET /api/health')).toBeGreaterThan(before);
}

async function expectAsBefore(page: Page) {
  await expect(page).toHaveURL('/notifications');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'device');
}

test.beforeEach(({ page }) => page.clock.install());

for (const { name, act, request, error, done } of actions) {
  test(`[003-AC18] ${name} waits for the server and is sent once`, async ({ page }) => {
    const server = await openOldPage(page);
    await actAndWait(server, () => act(page));
    await expect(waking(page)).toBeHidden();

    await page.clock.fastForward(5 * seconds);

    await expect(waking(page)).toBeVisible();
    expect(server.count(request)).toBe(0);
    await server.wake();
    await done(page);
    expect(server.count(request)).toBe(1);
  });

  test(`[003-AC19] ${name} gives up after 90 seconds and is not sent later`, async ({ page }) => {
    const server = await openOldPage(page);
    await actAndWait(server, () => act(page));
    await page.clock.fastForward(80 * seconds);
    // time for a mistake to show itself
    await page.waitForTimeout(500);
    await expect(waking(page)).toBeVisible();

    await page.clock.fastForward(10 * seconds);

    await expect(alert(page, error)).toBeVisible();
    await expect(waking(page)).toBeHidden();
    await expectAsBefore(page);
    await server.wake();
    await page.clock.fastForward(10 * seconds);
    await page.waitForTimeout(500);
    expect(server.count(request)).toBe(0);
    expect(await saved(page)).toMatchObject({ locale: 'en', theme: 'device' });
  });

  test(`[003-AC40] [003-AC42] ${name} stops when the connection is lost and is not sent later`, async ({ page, context }) => {
    const server = await openOldPage(page);
    await actAndWait(server, () => act(page));
    await page.clock.fastForward(5 * seconds);
    await expect(waking(page)).toBeVisible();

    await context.setOffline(true);

    await expect(alert(page, connectionLost)).toBeVisible();
    await expect(waking(page)).toBeHidden();
    await expectAsBefore(page);
    await server.wake();
    await context.setOffline(false);
    await page.clock.fastForward(10 * seconds);
    await page.waitForTimeout(500);
    expect(server.count(request)).toBe(0);
    expect(await saved(page)).toMatchObject({ locale: 'en', theme: 'device' });
  });
}

test('[003-AC18] another section opened during the wait does not cancel logout', async ({ page }) => {
  const server = await openOldPage(page);
  await actAndWait(server, () => page.getByRole('menuitem', { name: 'Log out' }).click());
  await page.keyboard.press('Escape');
  await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click();
  await expect(page).toHaveURL('/explore');

  await server.wake();

  await expect(page).toHaveURL('/login');
  expect(server.count('POST /api/auth/logout')).toBe(1);
});

test('[003-AC18] a section that asks the server after logout does not cancel it', async ({ page }) => {
  const server = await openOldPage(page);
  let endSession = () => {};
  let refuseSection = () => {};
  const ended = new Promise<void>((resolve) => (endSession = resolve));
  const refused = new Promise<void>((resolve) => (refuseSection = resolve));
  // the session ends, the section is refused, and only then the page hears about logout
  await page.route('**/api/auth/logout', async (route) => {
    const response = await route.fetch();
    endSession();
    await refused;
    await route.fulfill({ response });
  });
  await page.route('**/api/explore*', async (route) => {
    await ended;
    const response = await route.fetch();
    expect(response.status()).toBe(401);
    await route.fulfill({ response });
    // time for a mistake to show itself
    setTimeout(refuseSection, 500);
  });
  await actAndWait(server, () => page.getByRole('menuitem', { name: 'Log out' }).click());
  await page.keyboard.press('Escape');
  await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click();
  await expect(page).toHaveURL('/explore');

  await server.wake();

  await expect(page).toHaveURL('/login');
});

test('[003-AC18] a choice made before logout is saved first, even when logout hears the server earlier', async ({ page }) => {
  const server = await openOldPage(page);
  let answerChoice = () => {};
  const later = new Promise<void>((resolve) => (answerChoice = resolve));
  await page.route('**/api/health', (route) => later.then(() => route.fallback()), { times: 1 });
  const choiceAsked = page.waitForRequest('**/api/health');
  await choose(page, 'Dark');
  await choiceAsked;
  await actAndWait(server, () => page.getByRole('menuitem', { name: 'Log out' }).click());

  await server.wake();
  // time for a mistake to show itself
  await page.waitForTimeout(500);
  expect(server.count('POST /api/auth/logout')).toBe(0);
  const choiceSaved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  answerChoice();

  expect((await choiceSaved).status()).toBe(200);
  await expect(page).toHaveURL('/login');
  expect(server.requests.filter((request) => !request.startsWith('GET'))).toEqual([
    'PATCH /api/account',
    'POST /api/auth/logout',
  ]);
});

test('[003-AC39] of several choices only the last is saved, and its 90 seconds start anew', async ({ page }) => {
  const sent: unknown[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PATCH') sent.push(request.postDataJSON());
  });
  const server = await openOldPage(page);
  await actAndWait(server, () => choose(page, 'Dark'));
  await page.clock.fastForward(40 * seconds);
  await actAndWait(server, () => choose(page, 'Light'));
  await page.clock.fastForward(40 * seconds);
  await actAndWait(server, () => choose(page, 'Dark'));

  await page.clock.fastForward(80 * seconds);
  // time for a mistake to show itself
  await page.waitForTimeout(500);
  await expect(waking(page)).toBeVisible();
  await expect(menu(page).getByRole('alert')).toHaveCount(0);
  await server.wake();

  await expect.poll(() => saved(page)).toMatchObject({ theme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(sent).toEqual([{ theme: 'dark' }]);
});

test('[003-AC39] a language and a theme chosen during one wait are both saved', async ({ page }) => {
  const server = await openOldPage(page);
  await actAndWait(server, () => choose(page, 'Dark'));
  await actAndWait(server, () => choose(page, 'Русский'));

  await server.wake();

  await expect.poll(() => saved(page)).toMatchObject({ locale: 'ru', theme: 'dark' });
  expect(server.count('PATCH /api/account')).toBe(2);
});
