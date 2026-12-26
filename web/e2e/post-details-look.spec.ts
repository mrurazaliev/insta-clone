import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { editWindow, menuItem, openOwn, options, posts, postMenu } from './own-post';

const widths = [360, 414, 767, 768, 1024, 1280, 1920];

// nothing is wider than the page and the window, and every text can be read
async function looksRight(page: Page, place: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('[role=dialog]')].map((one) => one.scrollWidth - one.clientWidth),
    );
    expect(Math.max(...extra), `${place} ${width}px`).toBeLessThanOrEqual(0);
  }
  expect(await lowContrast(page), place).toEqual([]);
}

for (const [language, t] of Object.entries({ en, ru })) {
  for (const theme of ['light', 'dark']) {
    test(`[018-AC22] in ${language} the menu, the window of editing and the marks fit and are readable (${theme})`, async ({ page, account }) => {
      test.setTimeout(60_000);
      const { id } = await openOwn(page, account!.username);
      await page.request.patch(`${webUrl}/api/posts/${id}`, { data: { caption: 'new', isAi: true } });
      await prefer(page.request, { locale: language, theme });
      await page.goto(`/p/${id}`);
      await expect(posts(page).getByText(t['post.edited'], { exact: true })).toBeVisible();
      await expect(posts(page).getByText(t['post.ai'], { exact: true })).toBeVisible();
      await looksRight(page, 'post');

      await posts(page).getByRole('button', { name: t['post.options'] }).click();
      const menu = page.getByRole('dialog', { name: t['post.options'] });
      await expect(menu).toBeVisible();
      await looksRight(page, 'menu');

      await menu.getByRole('button', { name: t['post.edit'], exact: true }).click();
      const window = page.getByRole('dialog', { name: t['post.edit'], exact: true });
      await window.getByText(t['post.alt'], { exact: true }).click();
      await expect(window.getByRole('textbox', { name: t['post.altOf'].replace('{n}', '1') })).toBeVisible();
      await looksRight(page, 'edit');
    });
  }
}

test('[018-AC22] the menu, the mark and the alternative text work from the keyboard', async ({ page, account }) => {
  await openOwn(page, account!.username);
  await options(page).focus();
  await page.keyboard.press('Enter');
  await expect(postMenu(page)).toBeVisible();
  await menuItem(page, 'Edit').focus();
  await page.keyboard.press('Enter');
  // like every window, it takes the focus from the page to its first button (005-AC70)
  await expect(editWindow(page).locator(':focus')).toHaveCount(1);

  await editWindow(page).getByRole('switch', { name: 'AI content' }).focus();
  await page.keyboard.press('Space');
  await editWindow(page).getByText('Alt text', { exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(editWindow(page).getByRole('textbox', { name: 'Alt text of photo 1', exact: true })).toBeFocused();
  await page.keyboard.type('a cat');
  await editWindow(page).getByRole('button', { name: 'Save' }).focus();
  await page.keyboard.press('Enter');

  await expect(editWindow(page)).toHaveCount(0);
  await expect(posts(page).getByText('AI content')).toBeVisible();
  await expect(posts(page).getByRole('img', { name: 'a cat' })).toBeVisible();
});
