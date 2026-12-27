import { field, messages, newPerson } from './chats';
import { lowContrast } from './contrast';
import { devices, expect, prefer, test, type Page } from './fixtures';
import { addFriend, follow, main, newInstant, sendWindow, waitingFor } from './instants';
import { tabTo } from './keyboard';

// a false camera with a moving picture, and nobody asks about it
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

const camera = (page: Page) => page.getByRole('dialog', { name: 'Take a photo' });
const inCamera = (page: Page, name: string) => camera(page).getByRole('button', { name, exact: true });
const button = (page: Page, name = 'Take a photo') => main(page).getByRole('button', { name, exact: true });
const chosen = (page: Page) => main(page).getByRole('img', { name: 'Photo', exact: true });

type Seen = { seen: { asked: MediaStreamConstraints[]; tracks: MediaStreamTrack[]; loads: number } };
// remembers what was asked for and every camera that was turned on
const remember = (page: Page) =>
  page.addInitScript(() => {
    const seen = { asked: [] as MediaStreamConstraints[], tracks: [] as MediaStreamTrack[], loads: 0 };
    Object.assign(window, { seen });
    document.addEventListener('loadstart', ({ target }) => target instanceof HTMLVideoElement && seen.loads++, true);
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      seen.asked.push(wanted!);
      const stream = await ask(wanted);
      seen.tracks.push(...stream.getTracks());
      return stream;
    };
  });
const cameras = (page: Page) => page.evaluate(() => (window as unknown as Seen).seen.tracks.map(({ kind, readyState }) => `${kind} ${readyState}`));

async function openChat(page: Page, username: string) {
  await remember(page);
  await page.goto(`/messages/${username}`);
  await expect(field(page)).toBeVisible();
}
const isOn = (page: Page) => expect(inCamera(page, 'Take')).toBeEnabled({ timeout: 10_000 });

test('[042-AC1] [042-AC4] [042-AC5] in a chat: taken, retaken, sent as an ordinary photo', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris.username);
  // with a text there is no place for it, as for the microphone
  await field(page).fill('Look');
  await expect(button(page)).toBeHidden();
  await expect(button(page, 'Choose photo')).toBeVisible();
  await field(page).fill('');
  await button(page).click();
  await isOn(page);
  expect(await page.evaluate(() => (window as unknown as Seen).seen.asked.map(({ audio, video }) => [!!audio, !!video]))).toEqual([[false, true]]);
  expect(await cameras(page)).toEqual(['video live']);
  // the picture is not started again when it is ready
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as Seen).seen.loads)).toBe(1);

  await inCamera(page, 'Take').click();
  await expect(camera(page).getByRole('img', { name: 'The photo you took' })).toBeVisible();
  await expect.poll(() => cameras(page)).toEqual(['video ended']);
  await inCamera(page, 'Retake').click();
  await isOn(page);
  await inCamera(page, 'Take').click();
  await inCamera(page, 'Done').click();
  await expect(camera(page)).toHaveCount(0);
  // nothing goes by itself, and nobody is asked about leaving
  await expect(chosen(page)).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(messages(page)).toHaveCount(0);
  expect(await cameras(page)).toEqual(['video ended', 'video ended']);

  await field(page).fill('Look');
  await main(page).getByRole('button', { name: 'Send', exact: true }).click();
  await expect(messages(page)).toHaveCount(1);
  const his = await boris.context.newPage();
  await his.goto(`/messages/${account!.username}`);
  const photo = messages(his).getByRole('img');
  await expect(photo).toBeVisible();
  expect(await photo.evaluate(async (img: HTMLImageElement) => (await img.decode(), img.naturalWidth > img.naturalHeight))).toBe(true);
});

test('[042-AC1] the small window of chats has it too', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const boris = await newPerson(browser);
  await page.goto('/search');
  await page.getByRole('button', { name: /^Messages/ }).click();
  const small = page.getByRole('region', { name: 'Messages' });
  await small.getByRole('button', { name: 'New message' }).click();
  await small.getByRole('textbox').fill(boris.username);
  await small.getByRole('button', { name: boris.username }).click();
  await small.getByRole('button', { name: 'Chat', exact: true }).click();
  await small.getByRole('button', { name: 'Take a photo' }).click();
  await isOn(page);
  await inCamera(page, 'Take').click();
  await inCamera(page, 'Done').click();
  await expect(small.getByRole('img', { name: 'Photo', exact: true })).toBeVisible();
});

test('[042-AC2] [042-AC5] an Instant is taken on a computer and comes to a close friend', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await follow(boris.request, (await (await page.request.get('/api/account')).json()).username);
  await addFriend(page.request, boris.username);
  await page.goto('/messages');
  await newInstant(page).click();
  await sendWindow(page).getByRole('button', { name: 'Take a photo', exact: true }).click();
  await isOn(page);
  await inCamera(page, 'Take').click();
  await inCamera(page, 'Done').click();
  await expect(sendWindow(page).getByRole('img')).toBeVisible();
  await sendWindow(page).getByRole('button', { name: 'Send', exact: true }).click();
  await expect(sendWindow(page)).toHaveCount(0);
  expect((await waitingFor(boris.request)).map(({ instants }) => instants.length)).toEqual([1]);
});

test('[042-AC6] every way out turns the camera off, «Back» closes only its window', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris.username);
  const ways = [() => inCamera(page, 'Close').click(), () => page.keyboard.press('Escape'), () => page.goBack()];
  for (const [i, leave] of ways.entries()) {
    await button(page).click();
    await isOn(page);
    await leave();
    await expect(camera(page)).toHaveCount(0);
    await expect(page).toHaveURL(`/messages/${boris.username}`);
    await expect.poll(() => cameras(page)).toEqual(Array(i + 1).fill('video ended'));
    await expect(button(page)).toBeFocused();
  }

  // above another window
  await page.goto('/messages');
  await newInstant(page).click();
  await sendWindow(page).getByRole('button', { name: 'Take a photo', exact: true }).click();
  await isOn(page);
  await page.goBack();
  await expect(camera(page)).toHaveCount(0);
  await expect(sendWindow(page)).toBeVisible();
  await expect.poll(() => cameras(page)).toEqual(['video ended']);
  await page.goBack();
  await expect(sendWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/messages');

  // the browser is still asking when the window is closed
  await openChat(page, boris.username);
  await page.evaluate(() => {
    const real = navigator.mediaDevices.getUserMedia;
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      return real(wanted);
    };
  });
  await button(page).click();
  await page.keyboard.press('Escape');
  await expect.poll(() => cameras(page)).toEqual(['video ended']);
});

test('[042-AC7] the reason is said, and a file can still be chosen', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris.username);
  for (const [name, text] of [
    ['NotAllowedError', 'Allow access to the camera in your browser settings'],
    ['NotFoundError', 'No camera, or it is in use'],
    ['NotReadableError', 'No camera, or it is in use'],
  ]) {
    await page.evaluate((reason) => {
      const real = navigator.mediaDevices.getUserMedia;
      navigator.mediaDevices.getUserMedia = () => {
        navigator.mediaDevices.getUserMedia = real;
        return Promise.reject(new DOMException('', reason));
      };
    }, name!);
    await button(page).click();
    await expect(camera(page).getByRole('alert')).toHaveText(text!);
    await inCamera(page, 'Close').click();
  }

  // it was unplugged
  await button(page).click();
  await isOn(page);
  await page.evaluate(() => (window as unknown as Seen).seen.tracks.at(-1)!.dispatchEvent(new Event('ended')));
  await expect(camera(page).getByRole('alert')).toHaveText('No camera, or it is in use');
  await inCamera(page, 'Close').click();

  await page.evaluate(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }));
  await button(page).click();
  await expect(camera(page).getByRole('alert')).toHaveText("This browser can't take photos");
  await inCamera(page, 'Close').click();
  await expect(button(page, 'Choose photo')).toBeEnabled();
});

test.describe('a phone', () => {
  const { viewport, userAgent, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, isMobile, hasTouch });

  test('[042-AC3] the camera of the device is opened, no window', async ({ page, browser }) => {
    const boris = await newPerson(browser);
    await openChat(page, boris.username);
    const chooser = page.waitForEvent('filechooser');
    await button(page).click();
    const element = (await chooser).element();
    expect([await element.getAttribute('capture'), await element.getAttribute('accept')]).toEqual(['environment', 'image/*']);
    await expect(camera(page)).toHaveCount(0);
    expect(await cameras(page)).toEqual([]);
  });
});

test('[042-AC8] everything by keyboard', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await openChat(page, boris.username);
  await tabTo(page, button(page));
  await page.keyboard.press('Enter');
  await isOn(page);
  await expect(inCamera(page, 'Take')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(inCamera(page, 'Done')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(chosen(page)).toBeVisible();
  // a text can be added at once
  await expect(field(page)).toBeFocused();
});

for (const [locale, theme] of [['en', 'dark'], ['ru', 'light']] as const) {
  test(`[042-AC8] fits every width and can be read (${locale}, ${theme})`, async ({ page, browser }) => {
    const words = { en: ['Take a photo', 'Take', 'Done'], ru: ['Снять фото', 'Снять', 'Готово'] }[locale];
    const boris = await newPerson(browser);
    await prefer(page.request, { locale, theme });
    await page.goto(`/messages/${boris.username}`);
    const window = page.getByRole('dialog', { name: words[0] });
    const check = async (screen: string) => {
      for (const width of [360, 375, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `${screen} ${width}`).toBe(width);
        expect(await lowContrast(page), `${screen} ${width}`).toEqual([]);
        if (width < 768) for (const each of await window.getByRole('button').all()) expect((await each.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/camera-${screen}-${locale}-${width}.png` });
      }
    };
    await expect(button(page, words[0])).toBeVisible();
    // the hint of the empty field stays in one line beside all the buttons
    await page.setViewportSize({ width: 360, height: 800 });
    const line = page.getByRole('main').getByRole('textbox', { name: /^(Message|Напишите сообщение)…$/ });
    expect((await line.boundingBox())!.height).toBeLessThan(45);
    await check('chat');
    await button(page, words[0]).click();
    const take = window.getByRole('button', { name: words[1], exact: true });
    await expect(take).toBeEnabled({ timeout: 10_000 });
    await check('on');
    await take.click();
    await expect(window.getByRole('button', { name: words[2] })).toBeVisible();
    await check('taken');
  });
}
