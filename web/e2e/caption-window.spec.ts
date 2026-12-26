import { caption, createWindow, inWindow, openCaption, picture } from './create-window';
import { expect, test, type Page } from './fixtures';
import { choose, editWindow, field, openOwn, posts, save } from './own-post';
import { png } from './pictures';
import { onlyPostsOf } from './posts';

const two = [picture('one.png', png(300, 300)), picture('two.png', png(300, 300))];
const pick = async (page: Page, emoji: string) => {
  await page.getByRole('button', { name: 'Emoji' }).click();
  await page.getByRole('dialog', { name: 'Emoji' }).getByRole('button', { name: emoji }).click();
};

for (const [width, place] of [[360, 'above'], [1280, 'beside']] as const) {
  test(`[018-AC13] the photo stands ${place} the caption with the name of the author at ${width} px`, async ({ page, account }) => {
    await page.setViewportSize({ width, height: 800 });
    const check = async (window: ReturnType<typeof editWindow>, text: ReturnType<typeof field>) => {
      const photo = (await window.locator('img[src]').first().boundingBox())!;
      const words = (await text.boundingBox())!;
      if (place === 'above') expect(photo.y + photo.height).toBeLessThanOrEqual(words.y);
      else expect(photo.x + photo.width).toBeLessThanOrEqual(words.x);
      await expect(window.getByText(account!.username, { exact: true })).toBeVisible();
      expect(await window.evaluate((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
    };

    await openCaption(page, two);
    await check(createWindow(page), caption(page));
    await expect(createWindow(page).getByRole('group', { name: `Photo 1 of 2 by ${account!.username}` })).toBeVisible();
    await inWindow(page, 'Next photo').click();
    await expect(createWindow(page).getByRole('group', { name: 'Photo 2 of 2' })).toBeVisible();

    await openOwn(page, account!.username);
    await choose(page, 'Edit');
    await expect(editWindow(page).getByRole('img', { name: 'Photo 1 of 1' }).first()).toBeVisible();
    await check(editWindow(page), field(page));
  });
}

test('[018-AC14] an emoji stands where the person has stopped writing, and the writing goes on', async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  await openCaption(page, two);
  await caption(page).fill('good evening');
  await caption(page).press('Home');
  for (let i = 0; i < 4; i++) await caption(page).press('ArrowRight');
  await pick(page, '🔥');
  await expect(caption(page)).toBeFocused();
  await page.keyboard.type('!');
  await expect(caption(page)).toHaveValue('good🔥! evening');
  await expect(createWindow(page).getByText('14 / 2200')).toBeVisible();
  await inWindow(page, 'Share').click();
  await expect(createWindow(page)).toHaveCount(0);
  await expect(posts(page).getByText('good🔥! evening')).toBeVisible();

  await choose(page, 'Edit');
  await field(page).press('Control+End');
  await pick(page, '❤️');
  await expect(field(page)).toHaveValue('good🔥! evening❤️');
  // Escape closes only the list
  await page.getByRole('button', { name: 'Emoji' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Emoji' })).toHaveCount(0);
  await expect(field(page)).toBeFocused();
  await save(page).click();
  await expect(posts(page).getByText('good🔥! evening❤️')).toBeVisible();
});
