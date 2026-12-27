import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { field, messages, newPerson, send, sendText } from './chats';
import { lowContrast } from './contrast';
import { expect, filesUrl, prefer, test, webUrl, type APIRequestContext, type Locator, type Page } from './fixtures';
import { tabTo } from './keyboard';
import { sleepingServer, unanswered, wakingText } from './sleeping-server';

// a false microphone that beeps, and nobody asks about it
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] },
});

const recording = readFileSync('../backend/test/voices/voice.webm');
const sending = '**/api/chats/with/*/messages';
const button = (page: Page | Locator, name: string) => page.getByRole('button', { name, exact: true });
const main = (page: Page) => page.getByRole('main');
const alert = (page: Page) => main(page).getByRole('alert');
const record = (page: Page) => button(main(page), 'Record a voice message');
const position = (place: Locator) => place.getByRole('slider', { name: 'Position in the recording' });
const question = (page: Page) => page.getByRole('alertdialog', { name: "Discard changes? If you leave, they won't be saved." });

// remembers every microphone that was turned on
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = [];
    Object.assign(window, { tracks });
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      const stream = await ask(wanted);
      tracks.push(...stream.getTracks());
      return stream;
    };
  }),
);
const microphones = (page: Page) => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map(({ readyState }) => readyState));

async function openChat(page: Page, username: string) {
  await page.goto(`/messages/${username}`);
  await expect(field(page)).toBeVisible();
}

async function recordVoice(page: Page) {
  await record(page).click();
  await expect(main(page).locator('form').getByText('0:02', { exact: true })).toBeVisible();
  await button(main(page), 'Stop').click();
  await expect(button(main(page), 'Play')).toBeVisible();
}

async function sendVoice(request: APIRequestContext, to: string) {
  const file = await request.post(`${webUrl}/api/chat-voices`, { data: recording, headers: { 'Content-Type': 'audio/webm' } });
  const data = { requestId: randomUUID(), voice: (await file.json()).id, bars: Array.from({ length: 40 }, (_, i) => 20 + 2 * i) };
  const res = await request.post(`${webUrl}/api/chats/with/${to}/messages`, { data });
  expect(res.status()).toBe(201);
  return (await res.json()).id as string;
}

const kindsOf = async (request: APIRequestContext, name: string) =>
  ((await (await request.get(`${webUrl}/api/chats/with/${name}`)).json()) as { messages: { kind: string }[] }).messages.map(({ kind }) => kind);

test('[027-AC1] [027-AC2] [027-AC7] [027-AC10] a voice is recorded, listened to, sent, and the other person hears it', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  await openChat(page, boris.username);

  await record(page).click();
  await expect(main(page).getByRole('status').filter({ hasText: 'Recording' })).toBeVisible();
  await expect(main(page).locator('form').getByText('0:02', { exact: true })).toBeVisible();
  expect(await microphones(page)).toEqual(['live']);
  await button(main(page), 'Stop').click();
  await expect(button(main(page), 'Play')).toBeVisible();
  expect(await microphones(page)).toEqual(['ended']);

  await button(main(page), 'Play').click();
  await expect(button(main(page), 'Pause')).toBeVisible();
  await expect(button(main(page), 'Play')).toBeVisible();
  expect(await kindsOf(boris.request, account!.username)).toEqual(['text']);

  const his = await boris.context.newPage();
  await his.goto(`/messages/${account!.username}`);
  await expect(messages(his)).toHaveCount(1);
  await send(page).click();
  await expect(messages(page)).toHaveCount(2);
  await expect(field(page)).toBeFocused();
  await expect(messages(his)).toHaveCount(2, { timeout: 5000 });
  const voice = messages(his).last();
  await expect(voice).toContainText('0:02');
  await button(voice, 'Play').click();
  await expect.poll(() => position(voice).inputValue()).not.toBe('0');
  // at the end it goes back to the beginning
  await expect(button(voice, 'Play')).toBeVisible();
  await expect(position(voice)).toHaveValue('0');

  for (const [who, words] of [[page, 'You: Voice message'], [his, 'Voice message']] as const) {
    await who.goto('/messages');
    await expect(main(who).getByRole('listitem').getByRole('link').first()).toContainText(words);
  }
});

test('[027-AC2] after 5 minutes the recording stops by itself and is not sent', async ({ page, account, browser }) => {
  // the pieces that come every second come fifty times faster
  await page.addInitScript(() => {
    const start = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function () {
      start.call(this, 20);
    };
  });
  const boris = await newPerson(browser);
  await openChat(page, boris.username);
  await record(page).click();

  await expect(button(main(page), 'Play')).toBeVisible({ timeout: 25_000 });
  expect(await microphones(page)).toEqual(['ended']);
  await page.waitForTimeout(500);
  expect(await kindsOf(boris.request, account!.username)).toEqual([]);
});

test('[027-AC3] [027-AC5] [027-AC15] deleted, too short, and stopped by the microphone itself', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris.username);

  await record(page).click();
  await button(main(page), 'Delete recording').click();
  await expect(field(page)).toBeFocused();
  expect(await microphones(page)).toEqual(['ended']);

  await record(page).click();
  await button(main(page), 'Stop').click();
  await expect(alert(page)).toHaveText('The recording is too short');
  await expect(field(page)).toHaveValue('');

  await record(page).click();
  await expect(main(page).locator('form').getByText('0:02', { exact: true })).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
  await page.evaluate(() => {
    const { tracks } = window as unknown as { tracks: MediaStreamTrack[] };
    const last = tracks.at(-1)!;
    last.stop();
  });
  await expect(button(main(page), 'Play')).toBeVisible();
  await button(main(page), 'Delete recording').click();
  await expect(field(page)).toBeVisible();
});

test('[027-AC4] without a microphone the reason is said and the field works', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris.username);
  const refuse = (name: string) =>
    page.evaluate((reason) => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', reason));
    }, name);

  for (const [name, text] of [
    ['NotAllowedError', 'Allow access to the microphone in your browser settings'],
    ['NotFoundError', 'No microphone, or it is in use'],
    ['NotReadableError', 'No microphone, or it is in use'],
  ] as const) {
    await refuse(name);
    await record(page).click();
    await expect(alert(page)).toHaveText(text);
  }
  await page.evaluate(() => Object.assign(window, { MediaRecorder: undefined }));
  await record(page).click();
  await expect(alert(page)).toHaveText("This browser can't record sound");

  await field(page).fill('Hello');
  await expect(record(page)).toHaveCount(0);
  await send(page).click();
  await expect(messages(page)).toHaveCount(1);
});

test('[027-AC6] leaving asks, the recording goes on meanwhile, and «Discard» turns the microphone off', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris.username);
  const leave = () => page.getByRole('navigation').getByRole('link', { name: 'Reels' }).click();

  await record(page).click();
  await leave();
  await expect(question(page)).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await microphones(page)).toEqual(['live']);
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  await button(main(page), 'Stop').click();
  await expect(button(main(page), 'Play')).toBeVisible();

  await leave();
  await question(page).getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL('/reels');
  expect(await microphones(page)).toEqual(['ended']);
});

test('[027-AC6] in the small window: closing asks, and hidden with the window it stops', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: /^Messages/ }).click();
  const window = page.getByRole('region', { name: 'Messages' });
  await window.getByRole('listitem').getByRole('button').click();

  await button(window, 'Record a voice message').click();
  await expect(window.getByText('0:01', { exact: true })).toBeVisible();
  await button(window, 'Close').click();
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  expect(await microphones(page)).toEqual(['live']);
  await page.setViewportSize({ width: 900, height: 800 });
  await expect.poll(() => microphones(page)).toEqual(['ended']);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(button(window, 'Play')).toBeVisible();

  await button(window, 'Close').click();
  await question(page).getByRole('button', { name: 'Discard' }).click();
  await expect(window).toHaveCount(0);
});

test('[027-AC8] [027-AC17] an error keeps the recording, and there is no second message', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  // the news is silent, so the message does not appear by itself
  await page.route('**/api/chats/news', (route) => route.abort());
  await openChat(page, boris.username);
  await recordVoice(page);

  await page.route('**/api/chat-voices', (route) => route.fulfill({ status: 429, json: { code: 'too_many_requests' } }));
  await send(page).click();
  await expect(alert(page)).toHaveText('Too many requests. Try again later.');
  await expect(button(main(page), 'Play')).toBeVisible();
  await page.unroute('**/api/chat-voices');

  let files = 0;
  page.on('request', (request) => (files += Number(request.url().endsWith('/chat-voices'))));
  await page.route(sending, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await send(page).click();
  await expect(alert(page)).toHaveText("Couldn't send. Check your connection and try again.");
  await expect(button(main(page), 'Play')).toBeVisible();
  await page.unroute(sending);
  await send(page).click();
  await expect(messages(page)).toHaveCount(1);
  await expect(field(page)).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
  expect(files).toBe(1);
  expect(await kindsOf(boris.request, account!.username)).toEqual(['voice']);
});

test('[027-AC8] a sleeping server: the wait is said, then the voice is sent once', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const requests = unanswered(page);
  await openChat(page, boris.username);
  await recordVoice(page);
  await page.clock.install();
  await expect.poll(() => requests.size).toBe(0);
  const server = await sleepingServer(page);
  // the last answer is old, so the server is asked first
  await page.clock.fastForward(16 * 60_000);
  await send(page).click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await page.clock.fastForward(6000);
  await expect(main(page).getByText(wakingText)).toBeVisible();
  await expect(button(main(page), 'Play')).toBeVisible();

  await server.wake();
  await page.clock.fastForward(15_000);
  await expect(messages(page)).toHaveCount(1);
  expect(await kindsOf(boris.request, account!.username)).toEqual(['voice']);
});

test('[027-AC10] [027-AC11] a place is chosen by a press and by arrows, and only one plays', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  for (let i = 0; i < 2; i++) await sendVoice(boris.request, account!.username);
  await openChat(page, boris.username);
  const [first, second] = [messages(page).nth(0), messages(page).nth(1)];

  const { width, height } = (await position(first).boundingBox())!;
  await position(first).click({ position: { x: width / 2, y: height / 2 } });
  expect(Number(await position(first).inputValue())).toBeCloseTo(1, 0);
  await expect(first).toContainText(/0:0[01]/);
  await position(second).focus();
  await page.keyboard.press('ArrowRight');
  expect(Number(await position(second).inputValue())).toBeGreaterThan(0);
  await page.keyboard.press('Home');

  await button(first, 'Play').click();
  await expect(button(first, 'Pause')).toBeVisible();
  await button(second, 'Play').click();
  await expect(button(second, 'Pause')).toBeVisible();
  await expect(button(first, 'Play')).toBeVisible();
});

test('[027-AC12] an expired link is renewed once, and then the error has «Try again»', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendVoice(boris.request, account!.username);
  await openChat(page, boris.username);
  const voice = messages(page).first();
  let left = 1;
  await page.route(`${filesUrl}/**`, (route) => (left-- > 0 ? route.fulfill({ status: 403 }) : route.fallback()));

  await button(voice, 'Play').click();
  await expect.poll(() => position(voice).inputValue()).not.toBe('0');
  await expect(voice.getByRole('alert')).toHaveCount(0);

  await page.reload();
  left = 2;
  await button(voice, 'Play').click();
  await expect(voice.getByRole('alert')).toContainText("Couldn't load the voice message");
  await button(voice, 'Try again').click();
  await expect.poll(() => position(voice).inputValue()).not.toBe('0');
});

test('[027-AC13] a deleted voice goes away for both', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendVoice(page.request, boris.username);
  const his = await boris.context.newPage();
  await his.goto(`/messages/${account!.username}`);
  await expect(button(messages(his).first(), 'Play')).toBeVisible();
  await openChat(page, boris.username);

  await button(messages(page).first(), 'Delete message').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  for (const reader of [page, his]) await expect(reader.locator('[role=log] li')).toHaveCount(0, { timeout: 5000 });
});

test('[027-AC14] everything by keyboard', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris.username);
  await tabTo(page, record(page));
  await page.keyboard.press('Enter');
  await expect(button(main(page), 'Stop')).toBeFocused();
  await expect(main(page).locator('form').getByText('0:02', { exact: true })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(send(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(position(main(page))).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(button(main(page), 'Play')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(main(page), 'Pause')).toBeFocused();
  await tabTo(page, send(page));
  await page.keyboard.press('Enter');
  await expect(messages(page)).toHaveCount(1);
  await expect(field(page)).toBeFocused();
  await tabTo(page, button(messages(page).first(), 'Play'));
  await page.keyboard.press('Enter');
  await expect(button(messages(page).first(), 'Pause')).toBeVisible();
});

for (const [locale, theme, play] of [['en', 'dark', 'Play'], ['ru', 'light', 'Слушать']] as const) {
  test(`[027-AC14] fits every width and can be read (${locale}, ${theme})`, async ({ page, account, browser }) => {
    const boris = await newPerson(browser);
    for (const [from, to] of [[boris.request, account!.username], [page.request, boris.username]] as const) await sendVoice(from, to);
    await prefer(page.request, { locale, theme });
    await page.goto(`/messages/${boris.username}`);
    await expect(button(messages(page).last(), play)).toBeVisible();

    const check = async (screen: string) => {
      for (const width of [360, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `${screen} ${width}`).toBe(width);
        const wide = () => main(page).evaluate((all) => [...all.querySelectorAll('*')].filter((one) => getComputedStyle(one).overflowY === 'auto' && one.scrollWidth > one.clientWidth).length);
        await expect.poll(wide, `${screen} ${width}`).toBe(0);
        // the buttons beside a voice are not covered by it
        for (const row of await messages(page).all()) {
          for (const each of await row.getByRole('button').all()) await each.click({ trial: true, timeout: 2000 });
        }
        expect(await lowContrast(page), `${screen} ${width}`).toEqual([]);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/voice-${screen}-${locale}-${width}.png` });
      }
    };
    await check('chat');
    await button(main(page), { en: 'Record a voice message', ru: 'Записать голосовое' }[locale]).click();
    await expect(main(page).getByText({ en: 'Recording', ru: 'Идёт запись' }[locale], { exact: true })).toBeVisible();
    await check('recording');
    // one shorter than a second is not kept
    await expect(main(page).locator('form').getByText('0:02', { exact: true })).toBeVisible();
    await button(main(page), { en: 'Stop', ru: 'Остановить' }[locale]).click();
    // of the recording, the last of three
    await expect(button(main(page), play)).toHaveCount(3);
    await check('ready');
  });
}
