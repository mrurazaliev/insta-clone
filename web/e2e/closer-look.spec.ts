import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { fakeExplore, main, photos, searchField } from './discovery';
import { expect, prefer, test, webUrl } from './fixtures';
import { publish } from './posts';
import { otherPerson } from './reactions';

for (const [language, t] of Object.entries({ en, ru })) {
  test(`[032-AC22] in ${language} the new places are readable in both themes and fit from 360 to 1920 px`, async ({ page, account, playwright }) => {
    test.setTimeout(90_000);
    const word = `word${account!.username}`;
    const { id } = await publish((await otherPerson(playwright)).request, { caption: word });
    await page.request.put(`${webUrl}/api/posts/${id}/save`);
    await prefer(page.request, { locale: language });

    const places = [
      ['/', page.getByRole('main').getByRole('button', { name: t['saved.make'], exact: true }).first()],
      [`/p/${id}`, page.getByRole('button', { name: t['saved.undo'], exact: true })],
      [`/${account!.username}`, main(page).getByRole('heading', { name: t['steps.avatar'] })],
      [`/${account!.username}/saved`, photos(page)],
      [`/search?q=${word}`, photos(page)],
    ] as const;
    for (const theme of ['light', 'dark']) {
      await prefer(page.request, { theme });
      for (const [path, shown] of places) {
        await page.goto(path);
        await expect(shown).toBeVisible();
        for (const width of [360, 414, 767, 768, 1024, 1280, 1920]) {
          await page.setViewportSize({ width, height: 800 });
          const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(extra, `${path} ${theme} ${width}px`).toBeLessThanOrEqual(0);
        }
        expect(await lowContrast(page), `${path} ${theme}`).toEqual([]);
      }
    }
  });
}

test('[032-AC22] saving, the tab, the steps and the posts found work from the keyboard', async ({ page, account, playwright }) => {
  await fakeExplore(page, 0);
  const word = `word${account!.username}`;
  const { id } = await publish((await otherPerson(playwright)).request, { caption: word });

  await page.goto('/search');
  await searchField(page).focus();
  await page.keyboard.type(word);
  await expect(photos(page)).toHaveCount(1);
  // the cross that clears the field comes first (033)
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Clear', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(photos(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/p/${id}`);

  await page.getByRole('button', { name: 'Save', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove from saved', exact: true })).toBeFocused();

  await page.goto('/profile');
  await main(page).getByRole('link', { name: 'Reposts', exact: true }).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/${account!.username}/saved`);
  await expect(photos(page)).toHaveCount(1);

  await page.goto('/profile');
  await main(page).getByRole('region', { name: 'Getting started' }).getByRole('link', { name: 'Edit profile' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Edit profile' })).toBeVisible();
});
