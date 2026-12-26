import { test, prefer } from './fixtures';
import { fakeReels, madeUpReel, shownReel } from './reels';
const out = '../changes/038-reels-look/evidence';
const words = ['Какая красота!', 'Где это снято?', 'Орех в надёжных лапах 😄', 'Осень у реки, люблю такое время', 'Ещё!'];
for (const [name, width, height] of [['phone', 375, 812], ['small', 360, 640], ['tablet', 768, 1024], ['laptop', 1024, 768], ['wide', 1440, 900], ['huge', 1920, 1080]] as const) {
  test(`look ${name}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await prefer(page.request, { locale: 'ru', theme: name === 'tablet' || name === 'laptop' ? 'light' : 'dark' });
    await fakeReels(page, [madeUpReel(1, { caption: 'Орех не отдам. Видео из леса, снято осенью у реки, где белка собирает запасы на долгую зиму и никого не боится.', likes: 11, comments: 5 }), madeUpReel(2)]);
    await page.route('**/api/posts/post-1/comments*', (route) => route.fulfill({ json: { count: 5, next: null, comments: words.map((text, i) => ({ id: `c${i}`, author: i % 2 ? 'boris' : 'vera', authorAvatar: null, text, createdAt: '2026-12-26T10:00:00.000Z', mayDelete: false, likes: i, liked: false, answers: 0, parentId: null })) } }));
    await page.route('**/api/profiles/*/about', (route) => route.fulfill({ json: { username: 'anna', avatar: null, joined: '2026-12' } }));
    const shot = async (what: string) => {
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${out}/${name}-${what}.png` });
    };
    const menu = () => shownReel(page).getByRole('button', { name: 'Действия с публикацией' }).click();
    await page.goto('/reels');
    await page.waitForTimeout(1000);
    await page.keyboard.press(' ');
    await shot('reel');
    await shownReel(page).getByRole('button', { name: /^Комментарии/ }).click();
    await shot('comments');
    await page.keyboard.press('Escape');
    await menu();
    await shot('menu');
    await page.getByRole('menuitem', { name: 'Пожаловаться' }).click();
    await shot('report');
    await page.keyboard.press('Escape');
    await menu();
    await page.getByRole('menuitem', { name: 'Об аккаунте' }).click();
    await shot('about');
  });
}
