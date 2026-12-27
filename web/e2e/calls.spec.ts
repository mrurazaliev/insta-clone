import { newPerson, field, messages, send, sendText, setHidden } from './chats';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type APIRequestContext, type Browser, type Locator, type Page } from './fixtures';
import { tabTo } from './keyboard';
import { bell, inPanel, withNumber } from './notifications';
import { sleepingServer, unanswered, wakingText } from './sleeping-server';

// a false microphone that beeps and a false camera whose picture moves, and nobody asks about them
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });
test.setTimeout(60_000);

const soon = { timeout: 5000 };
const button = (place: Page | Locator, name: string) => place.getByRole('button', { name, exact: true });
const callWindow = (page: Page, video = false) => page.getByRole('region', { name: video ? 'Video call' : 'Call', exact: true });
const incoming = (page: Page) => page.getByRole('alertdialog');
const timer = (page: Page) => page.getByRole('timer');

// remembers the connections and every microphone and camera that was turned on
const remember = (page: Page) =>
  page.addInitScript(() => {
    const seen = { connections: [] as RTCPeerConnection[], tracks: [] as MediaStreamTrack[] };
    Object.assign(window, { seen });
    const Real = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Real {
      constructor(options?: RTCConfiguration) {
        super(options);
        seen.connections.push(this);
      }
    };
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      const stream = await ask(wanted);
      seen.tracks.push(...stream.getTracks());
      return stream;
    };
  });
type Seen = { seen: { connections: RTCPeerConnection[]; tracks: MediaStreamTrack[] } };

const areOff = (page: Page) =>
  expect.poll(() => page.evaluate(() => (window as unknown as Seen).seen.tracks.every(({ readyState }) => readyState === 'ended'))).toBe(true);

// how much sound and how many pictures have come from the other side
const received = (page: Page) =>
  page.evaluate(async () => {
    const stats = await (window as unknown as Seen).seen.connections.at(-1)!.getStats();
    const all = [...stats.values()].filter(({ type }) => type === 'inbound-rtp');
    return { sound: all.find(({ kind }) => kind === 'audio')?.totalAudioEnergy ?? 0, pictures: all.find(({ kind }) => kind === 'video')?.framesDecoded ?? 0 };
  });

async function hears(page: Page) {
  const { sound } = await received(page);
  await expect.poll(async () => (await received(page)).sound, { timeout: 10_000 }).toBeGreaterThan(sound + 0.0001);
}

// Two people with a chat: the page of the first is in it, the other is somewhere else.
async function twoPeople(page: Page, me: string, browser: Browser) {
  const boris = await newPerson(browser);
  await sendText(page.request, boris.username);
  await sendText(boris.request, me);
  const his = await boris.context.newPage();
  await Promise.all([remember(page), remember(his)]);
  await Promise.all([page.goto(`/messages/${boris.username}`), his.goto('/explore')]);
  await expect(button(page, 'Call')).toBeVisible();
  // a browser that has just started turns the microphone on for up to 2.5 seconds: not the time of a call
  await page.evaluate(async () => {
    const media = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    media.getTracks().forEach((track) => track.stop());
  });
  return { boris, his };
}

async function talk(page: Page, his: Page, video = false) {
  await button(page.getByRole('main'), video ? 'Video call' : 'Call').click();
  await button(incoming(his), 'Answer').click({ timeout: 8000 });
  for (const one of [page, his]) await expect(timer(one)).toBeVisible({ timeout: 10_000 });
}

const kindsOf = async (request: APIRequestContext, name: string) =>
  ((await (await request.get(`${webUrl}/api/chats/with/${name}`)).json()) as { messages: { kind: string }[] }).messages.map(({ kind }) => kind);

test('[028-AC1] [028-AC2] [028-AC3] a call with a voice: it rings, both hear each other, one hangs up', async ({ page, account, browser }) => {
  const { boris, his } = await twoPeople(page, account!.username, browser);
  await button(page.getByRole('main'), 'Call').click();
  await expect(callWindow(page).getByRole('status')).toHaveText('Calling…');
  await expect(incoming(his)).toHaveAccessibleName(`${account!.username} is calling you`, soon);
  await button(incoming(his), 'Answer').click();
  for (const one of [page, his]) await expect(timer(one)).toHaveText(/0:0[1-9]/, { timeout: 10_000 });
  await Promise.all([hears(page), hears(his)]);

  await button(callWindow(his), 'Hang up').click();
  await expect(callWindow(his)).toHaveCount(0);
  await expect(callWindow(page).getByRole('alert')).toHaveText('Call ended', soon);
  await Promise.all([areOff(page), areOff(his)]);
  await button(callWindow(page), 'Close').click();
  await expect(callWindow(page)).toHaveCount(0);
  expect(await kindsOf(boris.request, account!.username)).toEqual(['text', 'text']);
});

test('[028-AC2] [028-AC9] a video call: both see each other; the microphone and the camera go off and on', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  await button(page.getByRole('main'), 'Video call').click();
  await expect(incoming(his)).toHaveAccessibleName(`${account!.username}: video call`, soon);
  await button(incoming(his), 'Answer').click();
  await expect(timer(his)).toBeVisible({ timeout: 10_000 });

  const theirs = callWindow(his, true).getByLabel(`Video from ${account!.username}`);
  const own = callWindow(his, true).getByLabel('Your video');
  const [big, small] = [(await theirs.boundingBox())!, (await own.boundingBox())!];
  expect(big.width).toBeGreaterThan(small.width * 3);
  for (const one of [page, his]) await expect.poll(async () => (await received(one)).pictures, { timeout: 10_000 }).toBeGreaterThan(10);

  // the brightest point of the picture that has come
  const brightest = () =>
    theirs.evaluate((video: HTMLVideoElement) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 40, height: 30 });
      const context = canvas.getContext('2d')!;
      context.drawImage(video, 0, 0, 40, 30);
      return Math.max(...context.getImageData(0, 0, 40, 30).data.filter((_, i) => i % 4 !== 3));
    });
  await expect.poll(brightest).toBeGreaterThan(100);
  await button(callWindow(page, true), 'Turn camera off').click();
  await expect.poll(brightest, { timeout: 10_000 }).toBeLessThan(40);
  await button(callWindow(page, true), 'Turn camera on').click();
  await expect.poll(brightest, { timeout: 10_000 }).toBeGreaterThan(100);

  await hears(his);
  await button(callWindow(page, true), 'Mute').click();
  await page.waitForTimeout(1500);
  const { sound } = await received(his);
  await page.waitForTimeout(2500);
  expect((await received(his)).sound - sound).toBeLessThan(0.0001);
  await button(callWindow(page, true), 'Unmute').click();
  await hears(his);
});

test('[028-AC1] a second call right after the first rings within 5 seconds too', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  await talk(page, his);
  // his tab has not heard yet that the first call is over: it asks about it only every 3 seconds
  await his.route('**/api/calls/*', (route) => (route.request().method() === 'GET' ? undefined : route.fallback()));
  await button(callWindow(page), 'Hang up').click();
  await button(page.getByRole('main'), 'Call').click();
  await expect(incoming(his)).toBeVisible(soon);
  await expect(callWindow(his)).toHaveCount(0);
  await his.unroute('**/api/calls/*');
  await button(incoming(his), 'Answer').click();
  for (const one of [page, his]) await expect(timer(one)).toBeVisible({ timeout: 10_000 });
});

test('[028-AC3] a closed tab ends the call for the other', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  await talk(page, his);
  await his.close();
  await expect(callWindow(page).getByRole('alert')).toHaveText('Call ended', { timeout: 18_000 });
  await areOff(page);
});

test('[028-AC4] [028-AC13] declined in one of two tabs: the other tab forgets it, the caller learns', async ({ page, account, browser }) => {
  const { boris, his } = await twoPeople(page, account!.username, browser);
  const second = await boris.context.newPage();
  await second.goto('/');
  await button(page.getByRole('main'), 'Call').click();
  for (const one of [his, second]) await expect(incoming(one)).toBeVisible(soon);
  await button(incoming(his), 'Decline').click();
  await expect(incoming(his)).toHaveCount(0);
  await expect(incoming(second)).toHaveCount(0, soon);
  await expect(callWindow(page).getByRole('alert')).toHaveText('Call declined', soon);
  await areOff(page);

  // answered in one tab: the other forgets it too, and the conversation goes on
  await button(callWindow(page), 'Close').click();
  await button(page.getByRole('main'), 'Call').click();
  await expect(incoming(second)).toBeVisible(soon);
  await button(incoming(his), 'Answer').click();
  await expect(incoming(second)).toHaveCount(0, soon);
  await expect(timer(page)).toBeVisible({ timeout: 10_000 });
  await expect(callWindow(second)).toHaveCount(0);
});

test('[028-AC5] [028-AC15] cancelled by the caller: a missed call stays in the chat and in «Notifications»', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  await button(page.getByRole('main'), 'Call').click();
  await expect(incoming(his)).toBeVisible(soon);
  await button(callWindow(page), 'Hang up').click();
  await expect(callWindow(page)).toHaveCount(0);
  await expect(incoming(his)).toHaveCount(0, soon);
  await areOff(page);
  await expect(messages(page).last()).toContainText('Missed call', soon);
  await expect(bell(his)).toHaveAccessibleName(withNumber(1), soon);
  await bell(his).click();
  await expect(inPanel(his)).toContainText([`${account!.username}: missed call`]);
  await inPanel(his).getByRole('link', { name: 'missed call' }).click();
  await expect(his).toHaveURL(`/messages/${account!.username}`);
  await expect(messages(his).last()).toContainText('Missed call');
});

test('[028-AC5] nobody answers for 30 seconds', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  await button(page.getByRole('main'), 'Video call').click();
  await expect(incoming(his)).toBeVisible(soon);
  await expect(callWindow(page, true).getByRole('alert')).toHaveText('No answer', { timeout: 34_000 });
  await expect(incoming(his)).toHaveCount(0, soon);
  await expect(messages(page).last()).toContainText('Missed video call', soon);
});

test('[028-AC6] busy, and two who call each other', async ({ page, account, browser }) => {
  const { boris, his } = await twoPeople(page, account!.username, browser);
  await his.goto(`/messages/${account!.username}`);
  await Promise.all([page, his].map((one) => button(one.getByRole('main'), 'Call').click()));
  await expect.poll(async () => [await incoming(page).count(), await incoming(his).count()].sort(), { timeout: 8000 }).toEqual([0, 1]);
  const second = (await incoming(page).count()) ? page : his;
  await button(incoming(second), 'Answer').click();
  for (const one of [page, his]) await expect(timer(one)).toBeVisible({ timeout: 10_000 });

  const vera = await newPerson(browser);
  await sendText(vera.request, boris.username);
  const hers = await vera.context.newPage();
  await hers.goto(`/messages/${boris.username}`);
  await button(hers.getByRole('main'), 'Call').click();
  await expect(callWindow(hers).getByRole('alert')).toHaveText('Busy', { timeout: 8000 });
  await expect(incoming(his)).toHaveCount(0);
});

test('[028-AC7] a connection that never comes', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  // the addresses of his browser do not get out
  await his.addInitScript(() => {
    const Real = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Real {
      constructor() {
        super({ iceTransportPolicy: 'relay' });
      }
    };
  });
  await page.addInitScript(() => {
    const Real = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Real {
      constructor() {
        super({ iceTransportPolicy: 'relay' });
      }
    };
  });
  await Promise.all([page.reload(), his.reload()]);
  await button(page.getByRole('main'), 'Call').click();
  await button(incoming(his), 'Answer').click({ timeout: 10_000 });
  for (const one of [page, his]) await expect(callWindow(one).getByRole('status')).toHaveText('Connecting…', { timeout: 6000 });
  for (const one of [page, his]) {
    await expect(callWindow(one).getByRole('alert')).toHaveText("Couldn't connect: the network blocks the call", { timeout: 24_000 });
    await areOff(one);
  }
});

test('[028-AC7] a connection that is lost', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  await talk(page, his);
  // his browser is silent, but his tab still asks the server
  await his.evaluate(() => (window as unknown as Seen).seen.connections.at(-1)!.close());
  await expect(callWindow(page).getByRole('status')).toHaveText('Connecting…', { timeout: 15_000 });
  await expect(callWindow(page).getByRole('alert')).toHaveText('Connection lost', { timeout: 18_000 });
  await expect(callWindow(his).getByRole('alert')).toBeVisible(soon);
  await Promise.all([areOff(page), areOff(his)]);
});

test('[028-AC8] no microphone, no camera or an old browser: the reason is said', async ({ page, account, browser }) => {
  const { boris, his } = await twoPeople(page, account!.username, browser);
  const refuse = (one: Page, name: string) =>
    one.evaluate((reason) => {
      const { mediaDevices } = navigator;
      const real = mediaDevices.getUserMedia;
      mediaDevices.getUserMedia = () => {
        mediaDevices.getUserMedia = real;
        return Promise.reject(new DOMException('', reason));
      };
    }, name);
  const reasons = [
    ['NotAllowedError', 'Allow access to the microphone and camera in your browser settings'],
    ['NotFoundError', 'No microphone or camera, or they are in use'],
    ['NotReadableError', 'No microphone or camera, or they are in use'],
  ] as const;

  for (const [name, text] of reasons) {
    await refuse(page, name);
    await button(page.getByRole('main'), 'Video call').click();
    await expect(callWindow(page, true).getByRole('alert')).toHaveText(text);
    await button(callWindow(page, true), 'Close').click();
  }
  await expect(incoming(his)).toHaveCount(0);
  expect(await kindsOf(boris.request, account!.username)).toEqual(['text', 'text']);

  await button(page.getByRole('main'), 'Call').click();
  await expect(incoming(his)).toBeVisible(soon);
  for (const [name, text] of reasons) {
    await refuse(his, name);
    await button(incoming(his), 'Answer').click();
    await expect(incoming(his).getByRole('alert')).toHaveText(text);
  }
  // it still rings
  await button(incoming(his), 'Answer').click();
  await expect(timer(page)).toBeVisible({ timeout: 10_000 });
  await button(callWindow(page), 'Hang up').click();

  await page.evaluate(() => Object.assign(window, { RTCPeerConnection: undefined }));
  await button(page.getByRole('main'), 'Call').click();
  await expect(callWindow(page).getByRole('alert')).toHaveText("This browser can't make calls");
});

test('[028-AC10] the call goes on on other pages and on a hidden tab', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  await talk(page, his);
  await page.getByRole('navigation').getByRole('link', { name: 'Reels' }).click();
  await expect(page).toHaveURL('/reels');
  await expect(timer(page)).toBeVisible();
  await setHidden(page, true);
  // longer than the server waits for a silent tab
  await page.waitForTimeout(18_000);
  await hears(his);
  await expect(timer(his)).toBeVisible();
  await setHidden(page, false);
  await expect(timer(page)).toBeVisible();
});

test('[028-AC14] without the internet or with an error nobody is called, and not later either', async ({ page, account, browser }) => {
  const { boris, his } = await twoPeople(page, account!.username, browser);
  await page.context().setOffline(true);
  await button(page.getByRole('main'), 'Call').click();
  await expect(callWindow(page).getByRole('alert')).toHaveText("Connection lost. Try again when you're back online.");
  await page.context().setOffline(false);

  await page.route('**/api/calls', (route) => route.fulfill({ status: 500, json: { code: 'server_error' } }));
  await button(page.getByRole('main'), 'Call').click();
  await expect(callWindow(page).getByRole('alert')).toHaveText("Couldn't call. Try again");
  await page.unroute('**/api/calls');
  await areOff(page);

  await page.waitForTimeout(4000);
  await expect(incoming(his)).toHaveCount(0);
  expect(await kindsOf(boris.request, account!.username)).toEqual(['text', 'text']);
});

test('[028-AC14] a sleeping server: the wait is said, and a cancelled call is not made later', async ({ page, account, browser }) => {
  const requests = unanswered(page);
  const { his } = await twoPeople(page, account!.username, browser);
  await page.clock.install();
  // an answer that comes later would show an awake server
  await expect.poll(() => requests.size).toBe(0);
  const server = await sleepingServer(page);
  // the last answer is old, so the server is asked first
  await page.clock.fastForward(16 * 60_000);
  await button(page.getByRole('main'), 'Call').click();
  await expect(callWindow(page)).toBeVisible();
  // after the microphone, which takes its time
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await page.clock.fastForward(6000);
  await expect(callWindow(page).getByText(wakingText)).toBeVisible();
  await button(callWindow(page), 'Hang up').click();
  await expect(callWindow(page)).toHaveCount(0);
  await server.wake();
  await page.clock.fastForward(15_000);
  await his.waitForTimeout(4000);
  await expect(incoming(his)).toHaveCount(0);
  expect(server.count('POST /api/calls')).toBe(0);
});

test('[028-AC14] an answer that failed can be repeated, and a call that is over says so', async ({ page, account, browser }) => {
  const { his } = await twoPeople(page, account!.username, browser);
  await button(page.getByRole('main'), 'Call').click();
  await expect(incoming(his)).toBeVisible(soon);
  await his.route('**/api/calls/*/answer', (route) => route.fulfill({ status: 500, json: { code: 'server_error' } }));
  await button(incoming(his), 'Answer').click();
  await expect(incoming(his).getByRole('alert')).toHaveText("Couldn't call. Try again", soon);
  await his.unroute('**/api/calls/*/answer');
  await his.route('**/api/calls/*/answer', (route) => route.fulfill({ status: 409, json: { code: 'call_over' } }));
  await button(incoming(his), 'Answer').click();
  await expect(callWindow(his).getByRole('alert')).toHaveText('Call ended', soon);
  await areOff(his);
});

test('[028-AC12] everything by keyboard, and typing does not answer', async ({ page, account, browser }) => {
  const { boris, his } = await twoPeople(page, account!.username, browser);
  await his.goto(`/messages/${account!.username}`);
  await field(his).focus();
  await tabTo(page, button(page.getByRole('main'), 'Call'));
  await page.keyboard.press('Enter');
  await expect(button(callWindow(page), 'Hang up')).toBeFocused();
  await expect(incoming(his)).toBeFocused(soon);
  await his.keyboard.press('Enter');
  await his.keyboard.press('Space');
  await his.keyboard.press('Escape');
  await expect(incoming(his)).toBeVisible();
  await tabTo(his, button(incoming(his), 'Answer'));
  await his.keyboard.press('Enter');
  await expect(button(callWindow(his), 'Hang up')).toBeFocused(soon);
  await expect(timer(page)).toBeVisible({ timeout: 10_000 });
  await his.keyboard.press('Enter');
  await expect(callWindow(his)).toHaveCount(0);
  await expect(button(callWindow(page), 'Close')).toBeFocused(soon);
  await page.keyboard.press('Enter');
  await expect(button(page.getByRole('main'), 'Call')).toBeFocused();
  // the page under a conversation works
  await talk(page, his);
  await field(page).fill('Do you hear me?');
  await send(page).click();
  await expect(messages(page).last()).toContainText('Do you hear me?');
  expect((await kindsOf(boris.request, account!.username)).length).toBe(3);
});

for (const [locale, theme] of [['en', 'dark'], ['ru', 'light']] as const) {
  const words = {
    en: { call: 'Call', video: 'Video call', answer: 'Answer', hangUp: 'Hang up' },
    ru: { call: 'Позвонить', video: 'Видеозвонок', answer: 'Ответить', hangUp: 'Завершить' },
  }[locale];
  test(`[028-AC12] fits every width and can be read (${locale}, ${theme})`, async ({ page, account, browser }) => {
    const { boris, his } = await twoPeople(page, account!.username, browser);
    await Promise.all([page.request, boris.request].map((request) => prefer(request, { locale, theme })));
    await Promise.all([page.reload(), his.reload()]);

    const check = async (one: Page, screen: string, buttons: Locator) => {
      for (const width of [360, 768, 1280]) {
        await one.setViewportSize({ width, height: 740 });
        await expect.poll(() => one.evaluate(() => document.documentElement.scrollWidth), `${screen} ${width}`).toBe(width);
        for (const each of await buttons.all()) await expect(each).toBeInViewport({ ratio: 1 });
        expect(await lowContrast(one), `${screen} ${width}`).toEqual([]);
        if (process.env.SHOTS) await one.screenshot({ path: `${process.env.SHOTS}/call-${screen}-${locale}-${width}.png` });
      }
    };
    await button(page.getByRole('main'), words.video).click();
    await expect(incoming(his)).toBeVisible(soon);
    await check(his, 'incoming', incoming(his).getByRole('button'));
    await button(incoming(his), words.answer).click();
    await expect(timer(page)).toBeVisible({ timeout: 10_000 });
    const window = page.getByRole('region', { name: words.video, exact: true });
    await check(page, 'video', window.getByRole('button'));
    await button(window, words.hangUp).click();
    await button(page.getByRole('main'), words.call).click();
    await button(incoming(his), words.answer).click({ timeout: 8000 });
    await expect(timer(page)).toBeVisible({ timeout: 10_000 });
    await check(page, 'voice', page.getByRole('region', { name: words.call, exact: true }).getByRole('button'));
  });
}
