import { allow, answer, button, connected, devicesOf, falseDevices, friendWithBrowser, incoming, openChat, press, talk, watchDevices } from './calls';
import { messages } from './chats';
import { expect, test, type Page, type Route } from './fixtures';
import { connectionLost, serverError } from './panels';
import { sleepingServer, unanswered, wakingText } from './sleeping-server';

test.use({ launchOptions: falseDevices });
test.describe.configure({ timeout: 60_000 });

const soon = { timeout: 6000 };
const said = (page: Page) => talk(page).getByRole('status');
const alert = (page: Page) => incoming(page).getByRole('alert');

test.beforeEach(({ page }) => watchDevices(page));

// the addresses are taken out of what the browsers tell each other, so they never find one another
const withoutAddresses = async (route: Route) => {
  if (route.request().method() !== 'POST') return route.fallback();
  const data = route.request().postDataJSON() as Record<string, unknown>;
  for (const name of ['offer', 'answer']) {
    if (typeof data[name] === 'string') data[name] = data[name].replace(/a=candidate.*\r\n/g, '');
  }
  await route.continue({ postData: JSON.stringify(data) });
};

test('[028-AC7] a connection that never comes: both are told after 20 seconds', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username);
  for (const side of [page, boris.page]) await side.route('**/api/calls**', withoutAddresses);
  for (const side of [page, boris.page]) await side.route('**/api/calls/**', withoutAddresses);
  await openChat(page, boris.username);
  await press(page, 'Call');
  await answer(boris.page);
  await expect(said(boris.page)).toHaveText('Connecting…', soon);
  await expect(said(page)).toHaveText('Connecting…', soon);
  await page.waitForTimeout(14_000);
  await expect(said(page)).toHaveText('Connecting…');

  const text = "Couldn't connect: the network blocks the call";
  await expect(said(page)).toHaveText(text, { timeout: 12_000 });
  await expect(said(boris.page)).toHaveText(text, soon);
  expect(await devicesOf(page)).toEqual(['audio ended']);
  await expect(messages(page)).toHaveCount(1);
});

test('[028-AC7] a connection that is lost ends the call after 15 seconds', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username);
  await boris.page.addInitScript(() => {
    const Original = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Original {
      constructor(options?: RTCConfiguration) {
        super(options);
        Object.assign(window, { connection: this });
      }
    };
  });
  await boris.page.reload();
  await openChat(page, boris.username);
  await press(page, 'Call');
  await answer(boris.page);
  await connected(page, boris.page);

  // the tab goes on asking the server, only the way between the browsers is gone
  await boris.page.evaluate(() => (window as unknown as { connection: RTCPeerConnection }).connection.close());
  await page.waitForTimeout(10_000);
  await expect(talk(page).getByRole('button', { name: 'Hang up' })).toBeVisible();
  await expect(said(page)).toHaveText('Connection lost', { timeout: 15_000 });
  await expect(said(boris.page)).toHaveText('Call ended', soon);
  expect(await devicesOf(page)).toEqual(['audio ended']);
});

const breakDevices = (page: Page, name: string) =>
  page.addInitScript((error) => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', error));
  }, name);
const causes = [
  { name: 'NotAllowedError', text: 'Allow access to the microphone and camera in your browser settings' },
  { name: 'NotFoundError', text: 'No microphone or camera, or they are in use' },
  { name: 'NotReadableError', text: 'No microphone or camera, or they are in use' },
];

for (const { name, text } of causes) {
  test(`[028-AC8] ${name}: the caller does not call, the other one is told why`, async ({ page, context, account, browser }) => {
    const boris = await friendWithBrowser(browser, account!.username);
    await breakDevices(boris.page, name);
    await openChat(boris.page, account!.username);
    let calls = 0;
    boris.page.on('request', (request) => void (calls += Number(request.url().endsWith('/api/calls'))));
    await press(boris.page, 'Video call');
    await expect(said(boris.page)).toHaveText(text, soon);
    expect(calls).toBe(0);
    await button(boris.page, 'Close').click();

    await allow(context);
    await openChat(page, boris.username);
    await press(page, 'Call');
    await answer(boris.page);
    await expect(alert(boris.page)).toHaveText(text, soon);
    await expect(said(page)).toHaveText('Calling…');
  });
}

test('[028-AC8] the one who is called allows the microphone and answers the same call', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username);
  // a real refusal of the browser
  await boris.context.clearPermissions();
  await openChat(page, boris.username);
  await press(page, 'Call');
  await answer(boris.page);
  await expect(alert(boris.page)).toHaveText(causes[0]!.text, soon);
  await allow(boris.context);
  await answer(boris.page);
  await connected(page, boris.page);
});

test('[028-AC8] a browser that cannot call', async ({ page, account, browser }) => {
  const boris = await friendWithBrowser(browser, account!.username);
  await page.addInitScript(() => Object.assign(window, { RTCPeerConnection: undefined }));
  await openChat(page, boris.username);
  await press(page, 'Call');
  await expect(said(page)).toHaveText("This browser can't make calls", soon);
});

test('[028-AC14] calling without internet, or when the server fails', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username);
  await openChat(page, boris.username);
  await context.setOffline(true);
  await press(page, 'Call');
  await expect(said(page)).toHaveText(connectionLost);
  await context.setOffline(false);
  await page.waitForTimeout(4000);
  await expect(said(page)).toHaveText(connectionLost);
  await expect(incoming(boris.page)).toHaveCount(0);
  await button(page, 'Close').click();

  await page.route('**/api/calls', serverError);
  await press(page, 'Call');
  await expect(said(page)).toHaveText("Couldn't call. Try again", soon);
  expect(await devicesOf(page)).toEqual(['audio ended']);
});

test('[028-AC14] a sleeping server: the microphone is off while it wakes up, and a call that was cancelled is not made later', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username);
  await page.clock.install();
  const requests = unanswered(page);
  await openChat(page, boris.username);
  await expect.poll(() => requests.size).toBe(0);
  const server = await sleepingServer(page);
  // the site takes the server for a sleeping one after a while without answers
  await page.clock.fastForward(20 * 60_000);
  await press(page, 'Call');
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await page.clock.fastForward(6000);
  await expect(talk(page).getByText(wakingText)).toBeVisible();
  expect(await devicesOf(page)).toEqual([]);
  await button(page, 'Hang up').click();
  await server.wake();
  await page.clock.fastForward(5000);
  await page.waitForTimeout(3500);
  await expect(incoming(boris.page)).toHaveCount(0);
  expect(server.count('POST /api/calls')).toBe(0);
});

test('[028-AC14] answering: no internet, a failure, then the same call is answered', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username);
  await openChat(page, boris.username);
  await press(page, 'Call');
  await expect(incoming(boris.page)).toBeVisible(soon);
  await boris.context.setOffline(true);
  await answer(boris.page);
  await expect(alert(boris.page)).toHaveText(connectionLost);
  await boris.context.setOffline(false);

  // slowly: the browser that failed must not reach the caller's one meanwhile, or the next try does not connect
  const slowError = async (route: Route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await serverError(route);
  };
  await boris.page.route('**/api/calls/*/answer', slowError, { times: 1 });
  await answer(boris.page);
  await expect(alert(boris.page)).toHaveText("Couldn't call. Try again", soon);
  await answer(boris.page);
  await connected(page, boris.page);
});

test('[028-AC14] answering a call that is already over', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username);
  // boris hears only that it still rings
  let ringing: object | undefined;
  await boris.page.route('**/api/calls/*', async (route) => {
    ringing ??= (await (await route.fetch()).json()) as object;
    await route.fulfill({ json: ringing });
  });
  await openChat(page, boris.username);
  await press(page, 'Call');
  await expect.poll(() => ringing, soon).toBeTruthy();
  await button(page, 'Hang up').click();
  await expect(messages(page).last()).toContainText('Missed call', soon);
  await answer(boris.page);
  await expect(said(boris.page)).toHaveText('Call ended', soon);
  await expect(incoming(boris.page)).toHaveCount(0);
  expect(await boris.page.evaluate(() => document.activeElement?.tagName)).toBe('SECTION');
});
