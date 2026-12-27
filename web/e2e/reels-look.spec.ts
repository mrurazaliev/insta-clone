import { lowContrast } from './contrast';
import { expect, prefer, test, type Page } from './fixtures';
import { fakeFeed } from './posts';
import { fakeReelFiles, fakeReels, isPlaying, madeUpReel, shownReel } from './reels';

const widths = [360, 414, 767, 768, 1024, 1279, 1280, 1920];
const long = 'A very long caption about the sea, the wind and a dog that does not want to go home. '.repeat(20);
const words = {
  en: { video: 'Video by anna', next: 'Next reel', pause: 'Pause', play: 'Play', unmute: 'Unmute', like: 'Like', comments: 'Comments: 0', noSound: 'No sound', failed: "Couldn't load the video" },
  ru: { video: 'Видео автора anna', next: 'Следующий Reels', pause: 'Пауза', play: 'Продолжить', unmute: 'Включить звук', like: 'Нравится', comments: 'Комментарии: 0', noSound: 'Без звука', failed: 'Не удалось загрузить видео' },
};

const expectToFit = async (page: Page, screen: string) => {
  const outside = await page.evaluate(() => {
    const { scrollWidth, clientWidth, clientHeight } = document.documentElement;
    const parts = [...document.querySelectorAll('main article:not([inert]) :is(a, button, video), main > div > div > button')].filter((element) => {
      const { left, right, bottom, width } = element.getBoundingClientRect();
      return width > 0 && !element.closest('.overflow-y-auto .overflow-y-auto') && (left < 0 || right > clientWidth || bottom > clientHeight);
    });
    return [scrollWidth - clientWidth, ...parts.map((element) => element.outerHTML.slice(0, 120))];
  });
  expect(outside, screen).toEqual([0]);
};

for (const locale of ['en', 'ru'] as const) {
  test(`[012-AC28] the section «Reels» in both themes and at every width (${locale})`, async ({ page }, info) => {
    test.setTimeout(60_000);
    const t = words[locale];
    await prefer(page.request, { locale });
    const server = await fakeReels(page, [madeUpReel(1, { caption: long }), madeUpReel(2, { own: true }), madeUpReel(3)]);
    server.reels[1]!.video!.hasSound = false;
    server.files.expired.add('video-3');
    await page.route('**/api/posts/post-3', (route) => route.fulfill({ status: 500, json: { code: 'server_error' } }));
    const reel = shownReel(page);

    for (const theme of ['light', 'dark'] as const) {
      await prefer(page.request, { theme });
      await page.goto('/reels');
      await expect.poll(() => isPlaying(reel.locator('video'))).toBe(true);
      await expect(reel.locator('video')).toHaveAccessibleName(t.video);
      for (const name of [t.pause, t.unmute, t.like, t.comments]) await expect(reel.getByRole('button', { name, exact: true })).toBeVisible();

      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await expect(reel).toBeInViewport({ ratio: 0.99 });
        await expectToFit(page, `${theme} ${width}px`);
      }
      for (const width of [360, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        expect(await lowContrast(page), `${theme} ${width}px`).toEqual([]);
        await info.attach(`reels ${theme} ${width}`, { body: await page.screenshot(), contentType: 'image/png' });
      }

      await page.getByRole('main').getByRole('button', { name: t.next, exact: true }).click();
      await expect(reel.getByText(t.noSound, { exact: true })).toBeInViewport({ ratio: 1 });
      expect(await lowContrast(page), `${theme}, no sound`).toEqual([]);
      await page.keyboard.press('ArrowDown');
      await expect(reel.getByRole('alert')).toContainText(t.failed);
      expect(await lowContrast(page), `${theme}, an error`).toEqual([]);
    }
  });
}

test('[012-AC28] everything of a Reel is reached and pressed with the keyboard', async ({ page }) => {
  await fakeReels(page, [madeUpReel(1), madeUpReel(2)]);
  // «Follow» stands only beside a person whom the server knows
  await page.route('**/api/profiles/anna', (route) => route.fulfill({ json: { username: 'anna', followed: false, requested: false, isPrivate: false } }));
  await page.goto('/reels');
  await expect.poll(() => isPlaying(shownReel(page).locator('video'))).toBe(true);
  await expect(shownReel(page).getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
  await shownReel(page).getByRole('button', { name: 'Pause' }).focus();
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent);

  const order = [await focused()];
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    order.push(await focused());
  }
  // nothing of the Reel below, which is not on the screen
  expect(order).toEqual(['Pause', 'Unmute', expect.stringContaining('anna'), 'Follow', 'Like', 'Comments: 0', 'Repost', 'Share', 'Save', 'Post options', 'Next reel']);

  await page.keyboard.press('Enter');
  await expect(shownReel(page).getByText('reel 2')).toBeInViewport({ ratio: 1 });
});

test('[012-AC28] a Reel in the feed fits and is readable in both themes', async ({ page }) => {
  await fakeFeed(page, [madeUpReel(1)]);
  await fakeReelFiles(page);
  for (const theme of ['light', 'dark'] as const) {
    await prefer(page.request, { theme });
    await page.goto('/');
    await expect.poll(() => isPlaying(page.locator('video'))).toBe(true);
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const { x, width: wide } = (await page.locator('video').boundingBox())!;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(wide).toBe(Math.min(width, 520));
      expect(await lowContrast(page), `${theme} ${width}px`).toEqual([]);
    }
  }
});
