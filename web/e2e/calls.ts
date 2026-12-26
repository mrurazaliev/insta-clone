import { newPerson, sendText } from './chats';
import { expect, type Browser, type BrowserContext, type Page } from './fixtures';

// the false devices of Chromium: a beep every second and a moving picture
export const falseDevices = { args: ['--use-fake-device-for-media-stream'] };

export const allow = (context: BrowserContext) => context.grantPermissions(['microphone', 'camera']);

// The other person, who has a chat with me and stands on some page of the site.
export async function friendWithBrowser(browser: Browser, me: string, path = '/explore') {
  const friend = await newPerson(browser);
  await allow(friend.context);
  await sendText(friend.request, me);
  const page = await friend.context.newPage();
  await page.goto(path);
  return { ...friend, page };
}

export const openChat = async (page: Page, username: string) => {
  await page.goto(`/messages/${username}`);
  await expect(page.getByRole('main').getByRole('button', { name: 'Call', exact: true })).toBeVisible();
};
export const press = (page: Page, name: 'Call' | 'Video call') => page.getByRole('main').getByRole('button', { name, exact: true }).click();

// the window of a conversation and the one of a call that rings
export const talk = (page: Page) => page.getByRole('region', { name: /^(Call|Video call)$/ });
export const incoming = (page: Page) => page.getByRole('dialog', { name: /is calling you$|: video call$/ });
export const button = (page: Page, name: string) => talk(page).getByRole('button', { name, exact: true });
export const answer = (page: Page) => incoming(page).getByRole('button', { name: 'Answer' }).click();
export const time = (page: Page) => talk(page).getByText(/^\d+:\d\d$/);

export async function connected(...pages: Page[]) {
  for (const page of pages) await expect(time(page)).toBeVisible({ timeout: 15_000 });
}

// The loudest sound of the other person during a time: the beep comes once a second.
export const loudness = (page: Page, ms = 1500) =>
  talk(page)
    .locator('audio, video:not([muted])')
    .first()
    .evaluate(async (element: HTMLMediaElement, time) => {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      context.createMediaStreamSource(element.srcObject as MediaStream).connect(analyser);
      const values = new Uint8Array(analyser.fftSize);
      let most = 0;
      for (const end = Date.now() + time; Date.now() < end; ) {
        analyser.getByteTimeDomainData(values);
        most = Math.max(most, ...values.map((value) => Math.abs(value - 128)));
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      await context.close();
      return most;
    }, ms);

// The large picture: how bright its brightest point is, and whether it changes.
export const picture = (page: Page) =>
  talk(page)
    .locator('video')
    .first()
    .evaluate(async (video: HTMLVideoElement) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 48 });
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      const look = () => {
        context.drawImage(video, 0, 0, 64, 48);
        return [...context.getImageData(0, 0, 64, 48).data].filter((_, i) => i % 4 !== 3);
      };
      const before = look();
      await new Promise((resolve) => setTimeout(resolve, 500));
      const after = look();
      return { brightest: Math.max(...after), moves: before.some((value, i) => Math.abs(value - after[i]!) > 30) };
    });

// Remembers every track of the microphone and the camera, to see that they are off afterwards.
export const watchDevices = (page: Page) =>
  page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = [];
    Object.assign(window, { tracks });
    const devices = navigator.mediaDevices;
    const open = devices.getUserMedia.bind(devices);
    devices.getUserMedia = async (wanted) => {
      const stream = await open(wanted);
      tracks.push(...stream.getTracks());
      return stream;
    };
  });
export const devicesOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map(({ kind, readyState }) => `${kind} ${readyState}`));
