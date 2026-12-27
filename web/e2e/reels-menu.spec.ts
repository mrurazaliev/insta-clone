import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { fakeReels, madeUpReel, publishReel, shownReel } from './reels';

const dots = (page: Page) => shownReel(page).getByRole('button', { name: 'Post options' });
const menu = (page: Page) => page.getByRole('menu');
const row = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true });

async function open(page: Page, changes = {}) {
  await fakeReels(page, [madeUpReel(1, changes), madeUpReel(2)]);
  await page.goto('/reels');
  await expect(shownReel(page).getByText('reel 1')).toBeVisible();
  await dots(page).click();
}

for (const width of [375, 1440]) {
  test(`[038-AC8] the menu opens at its button with the rows that work (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page);
    await expect(page.getByRole('menuitem')).toHaveText(['Report', 'Go to post', 'Share…', 'Copy link', 'About this account']);
    // the page below the menu is hidden from a screen reader
    const below = page.locator('article:not([inert])').getByRole('button', { name: 'Post options', includeHidden: true });
    const [place, button] = [(await menu(page).boundingBox())!, (await below.boundingBox())!];
    expect(place.x).toBeGreaterThanOrEqual(0);
    expect(place.x + place.width).toBeLessThanOrEqual(width);
    expect(Math.min(Math.abs(place.y + place.height - button.y), Math.abs(place.y - button.y - button.height))).toBeLessThan(12);
    for (const one of await page.getByRole('menuitem').all()) expect((await one.boundingBox())!.height).toBeGreaterThanOrEqual(44);

    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);
    await expect(dots(page)).toBeFocused();
  });
}

test('[038-AC8] a link is copied, «Share…» opens the choice of a chat, «Go to post» the post', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await row(page, 'Copy link').click();
  await expect(menu(page).getByRole('status')).toHaveText('Link copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${webUrl}/p/post-1`);

  await row(page, 'Share…').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(dots(page)).toBeFocused();

  // from the keyboard
  await page.keyboard.press('Enter');
  await expect(row(page, 'Report')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(row(page, 'Go to post')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/p/post-1');
});

test('[038-AC8] my own Reel is edited and deleted from the menu', async ({ page }) => {
  const { id } = await publishReel(page.request, 'mine');
  const real = await (await page.request.get(`${webUrl}/api/posts/${id}`)).json();
  await fakeReels(page, [real, madeUpReel(2)]);
  await page.goto('/reels');
  await dots(page).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Delete', 'Edit', 'Go to post', 'Share…', 'Copy link', 'About this account']);

  await row(page, 'Edit').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL('/reels');

  await dots(page).click();
  await row(page, 'Delete').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect.poll(async () => (await page.request.get(`${webUrl}/api/posts/${id}`)).status()).toBe(404);
  await expect(shownReel(page).getByText('reel 2')).toBeVisible();
});

for (const [locale, theme, names] of [
  ['en', 'light', { options: 'Post options', report: 'Report', reason: 'Bullying or harassment', close: 'Close' }],
  ['ru', 'dark', { options: 'Действия с публикацией', report: 'Пожаловаться', reason: 'Оскорбления или травля', close: 'Закрыть' }],
] as const) {
  test(`[038-AC13] everything fits from 360 to 1920 px and is big enough for a finger (${locale}, ${theme})`, async ({ page }) => {
    await prefer(page.request, { locale, theme });
    await fakeReels(page, [madeUpReel(1), madeUpReel(2)]);
    for (const width of [360, 767, 768, 1024, 1920]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto('/reels');
      const reel = shownReel(page);
      await expect(reel.getByRole('button', { name: names.options })).toBeVisible();
      if (width < 768) for (const button of await reel.getByRole('button').all()) expect((await button.boundingBox())!.height, `${width}: ${await button.getAttribute('aria-label')}`).toBeGreaterThanOrEqual(44);

      await reel.getByRole('button', { name: names.options }).click();
      await page.getByRole('menuitem', { name: names.report }).click();
      const dialog = page.getByRole('dialog', { name: names.report });
      await expect(dialog.getByRole('button', { name: names.reason })).toBeInViewport({ ratio: 1 });
      if (width < 768) for (const button of await dialog.getByRole('button').all()) expect((await button.boundingBox())!.height, `${width}: ${await button.innerText()}`).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width}`).toBeLessThanOrEqual(0);
      await dialog.getByRole('button', { name: names.close }).click();
      await expect(dialog).toHaveCount(0);
    }
  });
}
