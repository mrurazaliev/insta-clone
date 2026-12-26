import { expect, test, webUrl } from './fixtures';
import { ofWeight, png } from './pictures';

const megabyte = 1024 * 1024;
const small = png(100, 100);

test('[005-AC28] a photo of 10 MB goes through the site, a heavier one gets a clear answer', async ({ page }) => {
  const send = (data: Buffer) =>
    page.request.post(`${webUrl}/api/photos?shape=square`, { data, headers: { 'Content-Type': 'image/png' } });

  const heaviest = await send(ofWeight(small, 10 * megabyte));
  expect(heaviest.status()).toBe(201);
  expect(await heaviest.json()).toEqual({ id: expect.any(String) });

  const tooHeavy = await send(ofWeight(small, 10 * megabyte + 1));
  expect([tooHeavy.status(), await tooHeavy.json()]).toEqual([422, expect.objectContaining({ code: 'photo_rejected', reason: 'weight' })]);

  const tooLarge = await send(png(10_000, 5_100));
  expect([tooLarge.status(), await tooLarge.json()]).toEqual([422, expect.objectContaining({ code: 'photo_rejected', reason: 'pixels' })]);

  // the site works as before
  expect((await page.request.get(`${webUrl}/api/account`)).status()).toBe(200);
});

// Next.js gives up after 30 seconds by itself, and a person with a slow connection may need more.
test('[005-AC28] [010-AC40] the site waits 130 seconds for the answer about a file, a video needs up to 120', async () => {
  const { default: config } = await import('../next.config');

  expect(config.experimental?.proxyTimeout).toBe(130_000);
});
