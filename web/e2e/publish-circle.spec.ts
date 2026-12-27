import type { Locator, Route } from '@playwright/test';
import { createWindow, inWindow, openCaption, picture } from './create-window';
import { expect, test, type Page } from './fixtures';
import { png } from './pictures';
import { publish } from './posts';
import { another } from './private';
import { inReelWindow, openReelWith, reelWindow } from './reels';
import { chooseFile, framed, inStoryWindow, openStoryWindow, storyWindow } from './stories';
import { clip } from './videos';

const red = picture('red.png', png(90, 160));

// The requests to this address stay without an answer.
async function hold(page: Page, address: string) {
  const held: Route[] = [];
  await page.route(address, (route) => void held.push(route));
  return held;
}

// A turning circle that is seen, and its words, which only a screen reader hears.
async function expectCircle(place: Locator, words: string | RegExp) {
  const circle = place.getByRole('status').filter({ hasText: words });
  await expect(circle.locator('svg')).toBeVisible();
  await expect(circle.locator('svg')).toHaveCSS('animation-name', 'spin');
  const { width, height } = (await circle.getByText(words).boundingBox())!;
  expect(width * height).toBeLessThanOrEqual(1);
}

test('[010-AC106] a post on its way: a circle, and the words for a screen reader only', async ({ page }, info) => {
  const held = await hold(page, '**/api/photos*');
  await openCaption(page, [red]);
  await inWindow(page, 'Share').click();
  await expect.poll(() => held.length).toBe(1);
  await expectCircle(createWindow(page), 'Sharing… 0 of 1');
  await expect(inWindow(page, 'Cancel')).toBeVisible();
  await page.screenshot({ path: info.outputPath('post.png') });
});

test('[010-AC106] a Story on its way: a circle', async ({ page }) => {
  const held = await hold(page, '**/api/story-files*');
  await openStoryWindow(page);
  await chooseFile(page, red);
  await expect(framed(page, 'red.png')).toBeVisible();
  await inStoryWindow(page, 'Share').click();
  await expect.poll(() => held.length).toBe(1);
  await expectCircle(storyWindow(page), 'Sharing…');
});

test('[010-AC106] a Reel: the same circle while the video is prepared and while it is sent', async ({ page }) => {
  // preparing stands still until go()
  await page.addInitScript(() => {
    const go = new Promise<void>((resolve) => Object.assign(window, { go: resolve }));
    const { flush } = VideoEncoder.prototype;
    VideoEncoder.prototype.flush = async function () {
      await go;
      return flush.call(this);
    };
  });
  await hold(page, '**/api/reel-files*');
  await openReelWith(page, clip('turned.mov'));
  await inReelWindow(page, 'Share').click();
  await expectCircle(reelWindow(page), /^Preparing video… \d+%$/);

  await page.evaluate(() => (window as unknown as { go: () => void }).go());
  await expectCircle(reelWindow(page), 'Sharing…');
});

test('[010-AC106] a post that goes into a Story: the circle stands in the button, which keeps its width', async ({ page, browser }, info) => {
  const anna = await another(browser);
  const { id } = await publish(anna.page.request);
  await page.goto(`/p/${id}`);
  await page.getByRole('main').getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('dialog', { name: 'Share', exact: true }).getByRole('button', { name: 'Add to your story' }).click();
  const button = storyWindow(page).locator('button[type="submit"]');
  await expect(button).toBeEnabled();

  // the first try and the one after an error
  for (const name of ['Share', 'Try again']) {
    const held = await hold(page, '**/api/stories');
    await expect(button).toHaveAccessibleName(name);
    const { width } = (await button.boundingBox())!;
    await button.click();
    await expect.poll(() => held.length).toBe(1);
    await expectCircle(button, 'Sharing…');
    expect((await button.boundingBox())!.width).toBe(width);
    await page.screenshot({ path: info.outputPath(`${name}.png`) });
    await held[0]!.fulfill({ status: 500, json: { code: 'server_error' } });
    await expect(button).toBeEnabled();
    await page.unroute('**/api/stories');
  }
});
