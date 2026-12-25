import { filesUrl, expect, prefer, test } from './fixtures';
import { blue, green, png, red, yellow } from './pictures';
import { fakeFeed, madeUpPost } from './posts';

// Pictures for evidence.md. To run again: copy to web/e2e/ and `npm --prefix web run e2e -- screenshots`.
const folder = '../changes/019-recommendations/evidence';
const list = [
  { username: 'dilnoza.travels', name: 'Дилноза Каримова', avatar: `${filesUrl}/files/a` },
  { username: 'mountains_of_pamir', name: 'Горы Памира', avatar: `${filesUrl}/files/b` },
  { username: 'farhod', name: '', avatar: null },
  { username: 'a_very_long_username_30_letters', name: 'Человек с очень длинным именем и фамилией', avatar: `${filesUrl}/files/c` },
  { username: 'tea.and.books', name: 'Чай и книги', avatar: null },
];

for (const { name, width, locale, theme, fails } of [
  { name: 'phone', width: 390, locale: 'ru', theme: 'light', fails: false },
  { name: 'laptop', width: 1280, locale: 'ru', theme: 'light', fails: false },
  { name: 'laptop-dark', width: 1280, locale: 'en', theme: 'dark', fails: false },
  { name: 'laptop-error', width: 1280, locale: 'ru', theme: 'light', fails: true },
]) {
  test.describe(name, () => {
    test.use({ viewport: { width, height: 844 }, deviceScaleFactor: 2 });
    test(name, async ({ page }) => {
      await prefer(page.request, { locale, theme });
      await fakeFeed(page, [madeUpPost(1, { shape: 'square' }), madeUpPost(2)]);
      for (const [key, colour] of [['a', red], ['b', green], ['c', blue]] as const) {
        await page.route(`${filesUrl}/files/${key}`, (route) => route.fulfill({ contentType: 'image/png', body: png(300, 300, [[colour, yellow], [yellow, colour]]) }));
      }
      await page.route('**/api/recommendations', (route) => (fails ? route.fulfill({ status: 500, json: { code: 'server_error' } }) : route.fulfill({ json: { people: list } })));
      await page.route('**/api/profiles/*/follow', (route) => route.fulfill({ json: { username: 'mountains_of_pamir', followed: true } }));
      await page.goto('/');
      const block = page.getByRole('region');
      if (fails) await expect(block.getByRole('button')).toBeVisible();
      else {
        await block.getByRole('button').nth(1).click();
        await expect(block.getByRole('button', { name: /^(Отписаться|Unfollow)$/ })).toBeVisible();
      }
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${folder}/${name}.png` });
    });
  });
}
