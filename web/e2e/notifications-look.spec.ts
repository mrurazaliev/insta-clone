import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl } from './fixtures';
import { put, rows } from './notifications';
import { publish } from './posts';
import { addComment, otherPerson } from './reactions';

for (const [language, t] of Object.entries({ en, ru })) {
  test(`[017-AC13] in ${language} the list is readable in both themes, nothing scrolls sideways from 360 to 1920 px`, async ({ page, account, playwright }) => {
    const anna = await otherPerson(playwright);
    const [post, gone] = [await publish(page.request), await publish(page.request)];
    await put(anna.request, `profiles/${account!.username}/follow`);
    await addComment(anna.request, post.id, 'a'.repeat(100));
    await put(anna.request, `posts/${gone.id}/like`);
    await page.request.delete(`${webUrl}/api/posts/${gone.id}`);
    await prefer(page.request, { locale: language });

    for (const theme of ['light', 'dark']) {
      await prefer(page.request, { theme });
      await page.goto('/notifications');
      await expect(rows(page)).toHaveCount(3);
      await expect(page.getByRole('heading', { name: t['nav.notifications'] })).toBeVisible();
      await expect(page.getByText(t['notification.unavailable'], { exact: true })).toBeVisible();
      await expect(rows(page).last()).toContainText(t['notification.follow']);
      for (const width of [360, 414, 767, 768, 1024, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(extra, `${theme} ${width}px`).toBeLessThanOrEqual(0);
      }
      expect(await lowContrast(page), theme).toEqual([]);
    }
  });
}

test('[017-AC13] the keyboard goes from the name to what it is about, and opens it', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const post = await publish(page.request);
  await addComment(anna.request, post.id, 'What a sea');
  await page.goto('/notifications');

  await rows(page).getByRole('link', { name: anna.username }).focus();
  await page.keyboard.press('Tab');
  await expect(rows(page).getByRole('link', { name: 'commented:' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/p/${post.id}`);
});
