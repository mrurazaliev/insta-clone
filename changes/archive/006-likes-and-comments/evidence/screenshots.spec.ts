import { filesUrl, expect, prefer, test } from './fixtures';
import { blue, green, png, red, yellow } from './pictures';
import { fakeFeed, madeUpPost } from './posts';

// Pictures for evidence.md. To run again: copy to web/e2e/ and `npm --prefix web run e2e -- screenshots`.
const folder = '../changes/006-likes-and-comments/evidence';
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const post = madeUpPost(1, { author: 'dilnoza.travels', shape: 'square', caption: 'Памир, перевал Ак-Байтал', likes: 24, liked: true, comments: 3 });
const list = [
  { id: 'c1', author: 'farhod', authorAvatar: `${filesUrl}/files/a`, text: 'Какой вид!\nКогда вы там были?', createdAt: ago(3), mayDelete: false },
  { id: 'c2', author: 'a_very_long_username_30_letters', authorAvatar: null, text: 'Очень красиво. '.repeat(8), createdAt: ago(130), mayDelete: false },
  { id: 'c3', author: 'tea.and.books', authorAvatar: `${filesUrl}/files/b`, text: 'Хочу туда', createdAt: ago(3000), mayDelete: true },
];

for (const { name, width, locale, theme, screen } of [
  { name: 'phone-feed', width: 390, locale: 'ru', theme: 'light', screen: 'feed' },
  { name: 'phone-comments', width: 390, locale: 'ru', theme: 'light', screen: 'page' },
  { name: 'laptop-comments', width: 1280, locale: 'ru', theme: 'light', screen: 'page' },
  { name: 'laptop-dark', width: 1280, locale: 'en', theme: 'dark', screen: 'page' },
  { name: 'laptop-delete', width: 1280, locale: 'ru', theme: 'light', screen: 'delete' },
]) {
  test.describe(name, () => {
    test.use({ viewport: { width, height: 844 }, deviceScaleFactor: 2 });
    test(name, async ({ page }) => {
      await prefer(page.request, { locale, theme });
      await fakeFeed(page, [post, madeUpPost(2)]);
      for (const [key, colour] of [['photo-1', green], ['a', red], ['b', blue]] as const) {
        await page.route(`${filesUrl}/files/${key}`, (route) => route.fulfill({ contentType: 'image/png', body: png(300, 300, [[colour, yellow], [yellow, colour]]) }));
      }
      await page.route('**/api/posts/post-1', (route) => route.fulfill({ json: post }));
      await page.route('**/api/posts/post-1/comments', (route) => route.fulfill({ json: { count: 3, comments: list, next: null } }));
      await page.goto(screen === 'feed' ? '/' : '/p/post-1');
      await expect(page.getByRole('article').first()).toBeVisible();
      if (screen !== 'feed') await expect(page.getByRole('main').getByRole('listitem').last()).toBeVisible();
      if (screen === 'delete') {
        await page.getByRole('button', { name: 'Удалить комментарий' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
      }
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${folder}/${name}.png`, fullPage: screen === 'page' });
    });
  });
}
