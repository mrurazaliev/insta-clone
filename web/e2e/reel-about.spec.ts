import { expect, prefer, test, webUrl } from './fixtures';
import { otherPerson } from './reactions';
import { fakeReels, openReels, publishReel, shownReel } from './reels';

test('[038-AC11] «About this account» says the username and the month, in both languages', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const { id } = await publishReel(anna.request, 'by the sea');
  await fakeReels(page, [await (await page.request.get(`${webUrl}/api/posts/${id}`)).json()]);
  const now = new Date();
  const month = (locale: string) => now.toLocaleDateString(locale, { month: 'long', day: 'numeric', timeZone: 'UTC' }).replace(/[\d\s]/g, '');

  for (const [locale, options, about, since] of [
    ['en', 'Post options', 'About this account', `Joined in ${month('en')} ${now.getUTCFullYear()}`],
    ['ru', 'Действия с публикацией', 'Об аккаунте', `На сайте с ${month('ru')} ${now.getUTCFullYear()}`],
  ] as const) {
    await prefer(page.request, { locale });
    await openReels(page);
    await shownReel(page).getByRole('button', { name: options }).click();
    await page.getByRole('menuitem', { name: about }).click();
    const dialog = page.getByRole('dialog', { name: about });
    await expect(dialog.getByText(anna.username, { exact: true })).toBeVisible();
    await expect(dialog.getByText(since, { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
});
