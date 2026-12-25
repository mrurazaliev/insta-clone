import { filesUrl, expect, prefer, test } from './fixtures';
import { blue, green, png, red, yellow } from './pictures';

// Pictures for evidence.md. To run again: copy to web/e2e/ and `npm --prefix web run e2e -- screenshots`.
const folder = '../changes/007-search-and-explore/evidence';
const found = [
  { username: 'dilnoza', name: 'Дилноза', avatar: `${filesUrl}/files/0` },
  { username: 'dilnoza.travels', name: 'Дилноза Каримова', avatar: `${filesUrl}/files/1` },
  { username: 'tea.and.books', name: 'Дилноза и книги', avatar: null },
];
const posts = Array.from({ length: 12 }, (_, i) => ({ id: `post-${i}`, author: `person.${i}`, photo: `${filesUrl}/files/${i}`, photos: 1 + (i % 3) }));
const colours = [[green, yellow], [red, yellow], [blue, yellow], [red, blue]] as const;

for (const { name, width, locale, theme, path } of [
  { name: 'phone-search', width: 390, locale: 'ru', theme: 'light', path: '/search?q=дилноза' },
  { name: 'phone-search-empty', width: 390, locale: 'ru', theme: 'light', path: '/search' },
  { name: 'phone-explore', width: 390, locale: 'ru', theme: 'light', path: '/explore' },
  { name: 'laptop-search', width: 1280, locale: 'en', theme: 'dark', path: '/search?q=дилноза' },
  { name: 'laptop-explore', width: 1280, locale: 'ru', theme: 'light', path: '/explore' },
]) {
  test.describe(name, () => {
    test.use({ viewport: { width, height: 844 }, deviceScaleFactor: 2 });
    test(name, async ({ page }) => {
      await prefer(page.request, { locale, theme });
      await page.route(`${filesUrl}/files/*`, (route) => {
        const [one, two] = colours[Number(route.request().url().split('/').at(-1)) % colours.length]!;
        return route.fulfill({ contentType: 'image/png', body: png(300, 300, [[one, two], [two, one]]) });
      });
      await page.route('**/api/search*', (route) => route.fulfill({ json: { people: found, more: false } }));
      await page.route('**/api/explore*', (route) => route.fulfill({ json: { posts, next: null } }));
      await page.goto(path);
      const main = page.getByRole('main');
      await expect(path === '/search' ? main.getByRole('link') : main.getByRole('link').nth(2)).toBeVisible();
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${folder}/${name}.png` });
    });
  });
}
