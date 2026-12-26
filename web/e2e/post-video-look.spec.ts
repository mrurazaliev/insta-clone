import { lowContrast } from './contrast';
import { caption, choose, createButton, createWindow, inWindow, picture, strip } from './create-window';
import { expect, filesUrl, prefer, test, type Page } from './fixtures';
import { png, red } from './pictures';
import { fakeFeed, madeUpPost } from './posts';
import { fakeReelFiles, isPlaying } from './reels';
import { clip, holdPreparing, letPrepare } from './videos';

const widths = [360, 414, 767, 768, 1024, 1279, 1280, 1920];
const words = {
  en: { title: 'Create new post', open: /^(Create post|Post)$/, drop: 'Drag photos and videos here', select: 'Select from device', more: 'Add more', remove: 'Remove video', next: 'Next', share: 'Share', preparing: /^Preparing video 1 of 1: \d+%$/, slide: 'Video 1 of 2 by anna', pause: 'Pause', unmute: 'Unmute' },
  ru: { title: 'Создание публикации', open: /^(Создать публикацию|Публикация)$/, drop: 'Перетащите сюда фото и видео', select: 'Выбрать на устройстве', more: 'Добавить ещё', remove: 'Убрать видео', next: 'Далее', share: 'Опубликовать', preparing: /^Готовим видео 1 из 1: \d+%$/, slide: 'Видео 1 из 2, автор anna', pause: 'Пауза', unmute: 'Включить звук' },
};
const files = [clip('wide.mp4'), picture('red.png', png(60, 40, [[red]]))];
const post = madeUpPost(1, {
  photos: [1, 2].map((n) => `${filesUrl}/files/cover-${n}`),
  videos: [{ link: `${filesUrl}/files/video-1`, hasSound: true }, null],
});

// Nothing of what can be pressed inside `box` is beyond the screen on the left or on the right.
const expectToFit = async (page: Page, box: string, screen: string) => {
  const outside = await page.evaluate((selector) => {
    const { scrollWidth, clientWidth } = document.documentElement;
    const parts = [...document.querySelectorAll(`${selector} :is(button, video, input[type=range])`)].filter((element) => {
      const { left, right, width } = element.getBoundingClientRect();
      return width > 0 && !element.closest('[inert]') && (left < 0 || right > clientWidth);
    });
    return [scrollWidth - clientWidth, ...parts.map((element) => element.outerHTML.slice(0, 120))];
  }, box);
  expect(outside, screen).toEqual([0]);
};

for (const locale of ['en', 'ru'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`[029-AC19] the window with a video, in every width (${locale}, ${theme})`, async ({ page }, info) => {
      const t = words[locale];
      await prefer(page.request, { locale, theme });
      await holdPreparing(page);
      await page.goto('/reels');
      const window = page.getByRole('dialog', { name: t.title });
      const press = (name: string) => window.getByRole('button', { name, exact: true }).click();
      const look = async (step: string) => {
        for (const width of widths) {
          await page.setViewportSize({ width, height: 800 });
          await expectToFit(page, '[role=dialog]', `${step} ${width}px`);
        }
        for (const width of [360, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          expect(await lowContrast(page), `${step} ${width}px`).toEqual([]);
          await page.screenshot({ path: info.outputPath(`${step}-${width}.png`) });
        }
      };

      await page.getByRole('button', { name: t.open }).first().click();
      await expect(window.getByText(t.drop)).toBeVisible();
      const chooser = page.waitForEvent('filechooser');
      await press(t.select);
      await (await chooser).setFiles(files);
      await expect(window.getByRole('button', { name: t.remove })).toBeVisible();
      await expect(window.getByRole('button', { name: t.more })).toBeVisible();
      await look('order');

      await press(t.next);
      await look('filters');
      await press(t.next);
      await press(t.share);
      await expect(window.getByText(t.preparing)).toBeVisible();
      await look('preparing');
    });

    test(`[029-AC19] a post with a video, in every width (${locale}, ${theme})`, async ({ page }, info) => {
      const t = words[locale];
      await prefer(page.request, { locale, theme });
      await fakeFeed(page, [post]);
      await fakeReelFiles(page);
      await page.route('**/api/posts/post-1', (route) => route.fulfill({ json: post }));
      const slides = page.getByRole('main').getByRole('group', { name: t.slide });

      for (const path of ['/', '/p/post-1']) {
        await page.goto(path);
        await expect.poll(() => isPlaying(slides.locator('video'))).toBe(true);
        await expect(slides.getByRole('button', { name: t.pause, exact: true })).toBeVisible();
        await expect(slides.getByRole('button', { name: t.unmute, exact: true })).toHaveCount(path === '/' ? 0 : 1);
        for (const width of widths) {
          await page.setViewportSize({ width, height: 800 });
          await expectToFit(page, 'main article', `${path} ${width}px`);
        }
        for (const width of [360, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          expect(await lowContrast(page), `${path} ${width}px`).toEqual([]);
          await page.screenshot({ path: info.outputPath(`${path === '/' ? 'feed' : 'post'}-${width}.png`) });
        }
      }
    });
  }
}

test('[029-AC19] a post with a video is made and watched with the keyboard alone', async ({ page }) => {
  await holdPreparing(page);
  await page.goto('/');
  await createButton(page).focus();
  await page.keyboard.press('Enter');
  await choose(page, files);
  await expect(strip(page)).toHaveCount(2);
  const press = async (name: string) => {
    await inWindow(page, name).focus();
    await page.keyboard.press('Enter');
  };

  // the video goes to the second place and back
  await press('Move later');
  await press('Move earlier');
  await press('Next');
  await press('Next');
  await caption(page).fill('with the keyboard');
  await press('Share');
  await expect(createWindow(page).getByText(/^Preparing video 1 of 1/)).toBeVisible();
  await letPrepare(page);
  await expect(createWindow(page)).toHaveCount(0, { timeout: 20_000 });

  const card = page.getByRole('main').getByRole('article').filter({ hasText: 'with the keyboard' });
  await expect.poll(() => isPlaying(card.locator('video'))).toBe(true);
  await card.getByRole('group', { name: /^Video 1 of 2/ }).focus();
  await page.keyboard.press('Space');
  await expect.poll(() => isPlaying(card.locator('video'))).toBe(false);
  await page.keyboard.press('ArrowRight');
  await expect(card.getByRole('group', { name: /^Photo 2 of 2/ })).toBeFocused();
});
