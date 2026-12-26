import { expect, filesUrl, test, type Page } from './fixtures';

// one pixel
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

// Answers instead of the storage and of foreign sites, and remembers what the browser asked for.
async function fakeAddresses(page: Page) {
  const asked: string[] = [];
  for (const address of [`${filesUrl}/**`, 'https://evil.test/**']) {
    await page.route(address, async (route) => {
      const url = route.request().url();
      asked.push(url);
      await (url.includes('.webm') ? route.fulfill({ contentType: 'video/webm', path: 'e2e/red.webm' }) : route.fulfill({ contentType: 'image/png', body: png }));
    });
  }
  return asked;
}

// Puts a photo or a video on the page, as our own code would. True when it can be seen.
const show = (page: Page, tag: 'img' | 'video', src: string) =>
  page.evaluate(
    ({ tag, src }) =>
      new Promise<boolean>((resolve) => {
        const element = document.createElement(tag);
        element.addEventListener('load', () => resolve((element as HTMLImageElement).naturalWidth > 0));
        element.addEventListener('loadeddata', () => resolve((element as HTMLVideoElement).videoWidth > 0));
        element.addEventListener('error', () => resolve(false));
        element.src = src;
        document.body.append(element);
      }),
    { tag, src },
  );

const link = (name: string) => `${filesUrl}/files/${name}?X-Amz-Signature=abc`;

test('[003-AC31] a photo and a video from our storage are shown', async ({ page }) => {
  const asked = await fakeAddresses(page);
  // not Home: its posts have photos of their own
  await page.goto('/notifications');

  expect(await show(page, 'img', link('photo.png'))).toBe(true);
  expect(await show(page, 'video', link('video.webm'))).toBe(true);

  expect(new Set(asked)).toEqual(new Set([link('photo.png'), link('video.webm')]));
});

for (const [name, address] of [
  ['another site', 'https://evil.test/files'],
  ['another bucket of the same storage', `${filesUrl}/other`],
] as const) {
  test(`[003-AC32] a photo and a video from ${name} are not even asked for`, async ({ page }) => {
    const asked = await fakeAddresses(page);
    // not Home: its posts have photos of their own
  await page.goto('/notifications');

    expect(await show(page, 'img', `${address}/photo.png`)).toBe(false);
    expect(await show(page, 'video', `${address}/video.webm`)).toBe(false);

    expect(asked).toEqual([]);
  });
}
