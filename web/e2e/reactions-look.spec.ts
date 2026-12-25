import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl } from './fixtures';
import { publish } from './posts';
import { comments, fakeComments, field, like, likes, savedComments, section, send, unlike } from './reactions';

const longText = `${'слово word '.repeat(20)}\n${'longwordwithoutspaces'.repeat(12)}`;

for (const [language, t] of Object.entries({ en, ru })) {
  test(`[006-AC21] in ${language} every text is readable in both themes and nothing scrolls sideways from 360 to 1920 px`, async ({ page }) => {
    test.setTimeout(90_000);
    const { id } = await publish(page.request);
    await page.request.put(`${webUrl}/api/posts/${id}/like`);
    await fakeComments(page, 3, longText);
    await prefer(page.request, { locale: language });

    for (const theme of ['light', 'dark']) {
      await prefer(page.request, { theme });
      await page.goto(`/p/${id}`);
      const list = page.getByRole('region', { name: t['comment.count'].replace('{n}', '3') });
      await expect(list.getByRole('listitem')).toHaveCount(3);
      await expect(page.getByRole('button', { name: t['story.unlike'], exact: true })).toBeVisible();
      await expect(list.getByRole('time').first()).toHaveText(t['time.now']);

      // an error in the field and one from the server
      const field = list.getByRole('textbox', { name: t['comment.field'] });
      await field.fill('hello');
      await list.getByRole('button', { name: t['comment.publish'], exact: true }).click();
      await expect(list.getByRole('alert')).toHaveText(t['error.send']);
      await field.fill('a'.repeat(2201));
      await expect(list.getByText(t['comment.long'])).toBeVisible();

      for (const width of [360, 414, 767, 768, 1024, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(extra, `${theme} ${width}px`).toBeLessThanOrEqual(0);
      }
      expect(await lowContrast(page), theme).toEqual([]);
    }
  });
}

test('[006-AC21] everything works from the keyboard', async ({ page }) => {
  const { id } = await publish(page.request);
  await page.goto(`/p/${id}`);

  await like(page).focus();
  await page.keyboard.press('Enter');
  await expect(likes(page, 1)).toBeVisible();
  await expect(unlike(page)).toBeFocused();

  await field(page).focus();
  await page.keyboard.type('from the keyboard');
  await page.keyboard.press('Tab');
  await expect(send(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(comments(page)).toHaveCount(1);
  await expect(field(page)).toBeFocused();

  // the comments stand before the field
  await page.keyboard.press('Shift+Tab');
  await expect(comments(page).getByRole('button', { name: 'Delete comment' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(comments(page).getByRole('button', { name: 'Like the comment' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(comments(page).getByRole('button', { name: /^Reply to/ })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(comments(page).getByRole('link')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).focus();
  await page.keyboard.press('Enter');
  await expect(comments(page)).toHaveCount(0);
  await expect(section(page)).toBeFocused();
  expect(await savedComments(page.request, id)).toEqual([]);
});
