import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { fakeExplore, fakeSearch, madeUpPeople, main, people, photos, searchField } from './discovery';
import { expect, prefer, test, type Page } from './fixtures';

const back = (page: Page) => main(page).getByRole('button', { name: 'Back', exact: true });
const clear = (page: Page) => main(page).getByRole('button', { name: 'Clear', exact: true });

test('[033-AC9] the field is round, with a magnifier and a hint, and its label is only heard', async ({ page }) => {
  await fakeExplore(page, 3);
  await page.goto('/search');
  await expect(searchField(page)).toHaveAttribute('placeholder', 'Search');
  await expect(main(page).getByText('Search', { exact: true })).toHaveCount(0);
  const frame = main(page).getByRole('search');
  await expect(frame.locator('svg').first()).toBeVisible();
  const { height } = (await frame.boundingBox())!;
  expect(await frame.evaluate((element) => parseFloat(getComputedStyle(element).borderRadius))).toBeGreaterThanOrEqual(height / 2);
});

test('[033-AC10] while there is a text, the cross clears it and the arrow returns Explore', async ({ page }) => {
  await fakeExplore(page, 3);
  await fakeSearch(page, { people: madeUpPeople(2), more: false });
  await page.goto('/search');
  await expect(photos(page)).toHaveCount(3);
  await expect(back(page)).toHaveCount(0);
  await expect(clear(page)).toHaveCount(0);

  await searchField(page).fill('some');
  await expect(people(page)).toHaveCount(2);
  await clear(page).click();
  await expect(searchField(page)).toHaveValue('');
  await expect(searchField(page)).toBeFocused();
  await expect(photos(page)).toHaveCount(3);
  await expect(page).toHaveURL('/search');

  await searchField(page).fill('some');
  await expect(page).toHaveURL('/search?q=some');
  await back(page).click();
  await expect(searchField(page)).toHaveValue('');
  await expect(searchField(page)).not.toBeFocused();
  await expect(photos(page)).toHaveCount(3);
  await expect(page).toHaveURL('/search');
});

test('[033-AC11] people are rows with a round photo, the username and the name under it', async ({ page }) => {
  await fakeSearch(page, { people: madeUpPeople(2), more: false });
  await page.goto('/search?q=some');
  const row = people(page).first();
  const [name, under] = [row.getByText('person.1'), row.getByText('Somebody')];
  expect((await under.boundingBox())!.y).toBeGreaterThan((await name.boundingBox())!.y);
  const photo = (await row.locator('span').first().boundingBox())!;
  expect([photo.width, photo.height]).toEqual([56, 56]);
});

test('[033-AC12] the tiles are tall and close together, a video has its mark; the grid of a profile stays square', async ({ page, account }) => {
  await fakeExplore(page, 3);
  const video = { id: 'reel-1', author: 'person.1', photo: 'http://127.0.0.1:1/none', photos: 0, isVideo: true };
  await page.route('**/api/search/posts*', (route) => route.fulfill({ json: { posts: [video], next: null } }));
  await page.goto('/search');
  const tiles = await Promise.all([0, 1].map(async (i) => (await photos(page).nth(i).boundingBox())!));
  expect(tiles[0]!.height / tiles[0]!.width).toBeCloseTo(4 / 3, 1);
  expect(tiles[1]!.x - tiles[0]!.x - tiles[0]!.width).toBeCloseTo(1, 0);

  await searchField(page).fill('some');
  await expect(main(page).locator('a[href="/p/reel-1"] [data-video]')).toBeVisible();

  const post = { id: 'post-1', photo: 'http://127.0.0.1:1/none', photos: 1 };
  await page.route(`**/api/profiles/${account!.username}/posts*`, (route) => route.fulfill({ json: { posts: [post], next: null } }));
  await page.goto('/profile');
  const { width, height } = (await main(page).locator('a[href="/p/post-1"]').boundingBox())!;
  expect(height).toBeCloseTo(width, 0);
});

test('[033-AC13] on a phone everything is big enough for a finger and inside the screen', async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await fakeSearch(page, { people: madeUpPeople(3), more: false });
  await page.goto('/search?q=some');
  await expect(people(page)).toHaveCount(3);
  const press = async () => {
    const targets = page.locator('header, nav, main, [role=menu]').locator('a, button, [role=menuitem], [role=menuitemradio]').filter({ visible: true });
    for (const target of await targets.all()) {
      const { x, width, height } = (await target.boundingBox())!;
      const name = await target.evaluate((element) => element.outerHTML.slice(0, 120));
      expect(Math.min(width, height), name).toBeGreaterThanOrEqual(44);
      expect(x >= 0 && x + width <= 375, name).toBe(true);
    }
  };
  await press();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.waitForTimeout(300);
  await press();
  await page.screenshot({ path: info.outputPath('more-phone.png') });
  await page.getByRole('menuitem', { name: 'Switch appearance' }).click();
  await press();
  await page.screenshot({ path: info.outputPath('appearance-phone.png') });
});

for (const [language, t] of Object.entries({ en, ru })) {
  for (const theme of ['light', 'dark']) {
    test(`[033-AC13] the menu, «More» and the search fit and are readable (${language}, ${theme})`, async ({ page }, info) => {
      test.setTimeout(60_000);
      await fakeExplore(page, 6);
      await fakeSearch(page, { people: madeUpPeople(4), more: false });
      await prefer(page.request, { locale: language, theme });
      await page.goto('/search');
      const field = main(page).getByRole('searchbox', { name: t['nav.search'] });
      const look = async (name: string) => {
        for (const width of [360, 375, 768, 1920, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name} ${width}`).toBe(true);
          if (width === 375 || width === 1280) await page.screenshot({ path: info.outputPath(`${name}-${width}.png`), animations: 'disabled' });
        }
        expect(await lowContrast(page), name).toEqual([]);
      };
      await expect(photos(page)).toHaveCount(6);
      await look('explore');
      await field.fill('some');
      await expect(people(page)).toHaveCount(4);
      await look('people');
      await page.getByRole('button', { name: t['menu.more'], exact: true }).click();
      await page.waitForTimeout(300);
      await look('more');
      await page.getByRole('menuitem', { name: t['menu.appearance'] }).click();
      await look('appearance');
    });
  }
}
