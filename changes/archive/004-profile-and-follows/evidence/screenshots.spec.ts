import { randomBytes } from 'node:crypto';
import { createAccount, expect, prefer, test, visitorAddress, webUrl, type Page } from './fixtures';
import { picture } from './create-window';
import { blue, green, png, red, yellow } from './pictures';
import { publish } from './posts';

// The walk of 004: pictures for evidence.md, and every screen must fit into the width.
// To run again: copy to web/e2e/ and `npm --prefix web run e2e -- screenshots`.
const folder = '../changes/004-profile-and-follows/evidence';
const main = (page: Page) => page.getByRole('main');
const face = (colour: typeof red | typeof green | typeof blue) => png(300, 300, [[colour, yellow, colour], [yellow, colour, yellow], [colour, yellow, colour]]);
// the longest username there can be
const longName = () => `anna.${randomBytes(12).toString('hex')}x`.slice(0, 30);

const devices = [
  { name: 'phone', viewport: { width: 390, height: 844 }, locale: 'ru', theme: 'light' },
  { name: 'laptop', viewport: { width: 1280, height: 800 }, locale: 'ru', theme: 'light' },
  { name: 'dark', viewport: { width: 390, height: 844 }, locale: 'en', theme: 'dark' },
] as const;

for (const { name, viewport, locale, theme } of devices) {
  test.describe(name, () => {
    test.use({ viewport, deviceScaleFactor: 2 });

    test(`the walk of 004 (${name})`, async ({ page, playwright, browser }) => {
      test.setTimeout(90_000);
      const shot = async (what: string) => {
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(400);
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(extra, `${what} ${name}`).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `${folder}/${name}-${what}.png` });
      };
      const person = async (colour: typeof red | typeof green | typeof blue, bio: string) => {
        const request = await playwright.request.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
        const { username } = await createAccount(request, { username: longName() });
        await request.put(`${webUrl}/api/avatar`, { data: face(colour), headers: { 'Content-Type': 'image/png' } });
        await request.patch(`${webUrl}/api/profiles`, { data: { name: 'Анна Рахимова', bio } });
        for (const c of [colour, yellow, colour, blue]) await publish(request, { caption: 'Вечер в горах', photos: [png(300, 300, [[c]])] });
        return { username, request };
      };
      await prefer(page.request, { locale, theme });
      const followed = await person(green, 'Горы, чай и книги.\nДушанбе');
      await person(blue, 'Незнакомый человек');
      await page.request.patch(`${webUrl}/api/profiles`, { data: { name: 'Хабиба', bio: 'Учусь делать сайты' } });
      await publish(page.request, { caption: 'Мой пост', photos: [png(300, 300, [[red]])] });

      await page.goto('/profile');
      await main(page).getByRole('button', { name: /^(Редактировать профиль|Edit profile)$/ }).click();
      const choose = async (file: ReturnType<typeof picture>) => {
        const chooser = page.waitForEvent('filechooser');
        await main(page).getByRole('button', { name: /^(Изменить фото|Change photo)$/ }).click();
        await (await chooser).setFiles(file);
      };
      await choose(picture('записка.txt', Buffer.from('not a photo')));
      await expect(main(page).getByRole('alert')).toBeVisible();
      await shot('004-AC21-refused');
      await choose(picture('я.png', face(red)));
      await expect(main(page).locator('form img')).toBeVisible();
      await shot('004-AC20-form');
      await main(page).getByRole('button', { name: /^(Отмена|Cancel)$/ }).click();
      await shot('004-AC19-my-profile');

      await page.goto(`/${followed.username}`);
      await main(page).getByRole('button', { name: /^(Подписаться|Follow)$/ }).click();
      await expect(main(page).getByRole('button', { name: /^(Отписаться|Unfollow)$/ })).toBeVisible();
      await shot('004-AC9-person');
      await page.goto(`/${followed.username}/followers`);
      await shot('004-AC11-followers');

      await page.goto('/');
      await expect(main(page).getByRole('article').nth(1).getByRole('heading')).toHaveText(followed.username);
      await shot('004-AC24-home');
      await main(page).getByRole('article').first().locator('a:has(time)').click();
      await expect(main(page).getByRole('article')).toHaveCount(1);
      await shot('004-AC27-post');

      const guest = await browser.newContext({ viewport, deviceScaleFactor: 2 });
      const guestPage = await guest.newPage();
      await guestPage.goto(`${webUrl}/${followed.username}`);
      await expect(guestPage).toHaveURL(/\/login\?next=/);
      await guestPage.screenshot({ path: `${folder}/${name}-004-AC28-guest.png` });
      await guest.close();
    });
  });
}
