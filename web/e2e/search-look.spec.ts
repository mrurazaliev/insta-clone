import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { fakeExplore, fakeSearch, madeUpPeople, main, people, photos, searchField } from './discovery';
import { createAccount, expect, prefer, test, type Page } from './fixtures';

async function fits(page: Page, what: string) {
  for (const width of [360, 414, 767, 768, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `${what} ${width}px`).toBeLessThanOrEqual(0);
  }
  expect(await lowContrast(page), what).toEqual([]);
}

for (const [language, t] of Object.entries({ en, ru })) {
  test(`[007-AC15] in ${language} search and Explore are readable in both themes and fit from 360 to 1920 px`, async ({ page }) => {
    test.setTimeout(90_000);
    const longest = { username: 'w'.repeat(30), name: 'Ш'.repeat(64), avatar: null };
    const server = await fakeSearch(page, { people: [longest, ...madeUpPeople(29)], more: true });
    await fakeExplore(page, 12);
    await prefer(page.request, { locale: language });

    for (const theme of ['light', 'dark']) {
      await prefer(page.request, { theme });
      await page.goto('/search');
      const box = main(page).getByRole('searchbox', { name: t['nav.search'] });
      await expect(main(page).getByText(t['empty.search.text'])).toBeVisible();
      await fits(page, `${theme} empty`);

      await box.fill('w');
      await expect(main(page).getByText(t['search.more'].replace('{n}', '30'))).toBeVisible();
      await fits(page, `${theme} people`);

      server.answer = { people: [], more: false };
      await box.fill('nobody');
      await expect(main(page).getByText(t['search.nobody'])).toBeVisible();
      await fits(page, `${theme} nobody`);
      server.answer = { people: [longest, ...madeUpPeople(29)], more: true };

      await page.goto('/explore');
      await expect(photos(page)).toHaveCount(12);
      await fits(page, `${theme} Explore`);
    }
  });
}

test('[007-AC15] search and Explore work from the keyboard', async ({ page, request }) => {
  const { username } = await createAccount(request);
  await page.goto('/search');
  await searchField(page).focus();
  await page.keyboard.type(username);
  await expect(people(page)).toHaveCount(1);
  // Enter does not reload the page or lose the text
  await page.keyboard.press('Enter');
  await expect(searchField(page)).toHaveValue(username);
  await page.keyboard.press('Tab');
  await expect(people(page).getByRole('link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/${username}`);

  await fakeExplore(page, 3);
  await page.goto('/explore');
  await photos(page).first().focus();
  await page.keyboard.press('Tab');
  await expect(photos(page).nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/p/post-2');
});
