// Takes the screenshots in this folder. To run again: copy to web/e2e/ and `npm --prefix web run e2e -- screenshots`.
import { expect, test, type Page } from '@playwright/test';
import { sections } from './sections';

const out = (name: string) => `../changes/001-app-foundation/evidence/001-${name}.png`;
const shot = (page: Page, name: string) => page.screenshot({ path: out(name) });
const main = (page: Page) => page.getByRole('main');
const cookie = (page: Page, name: string, value: string) =>
  page.context().addCookies([{ name, value, url: 'http://localhost:3100' }]);
const size = (page: Page, width: number) => page.setViewportSize({ width, height: 800 });
const ready = (page: Page) => expect(main(page).getByRole('link')).toBeVisible();

test('menu, widths, languages, themes', async ({ page }) => {
  await size(page, 1280);
  await page.goto('/');
  await ready(page);
  await shot(page, 'AC1');
  await shot(page, 'AC2');
  await shot(page, 'AC6');
  await shot(page, 'AC9');
  await page.goto('/messages');
  await ready(page);
  await shot(page, 'AC3');

  await size(page, 360);
  await shot(page, 'AC4');
  await size(page, 1024);
  await shot(page, 'AC5');
  await page.getByRole('navigation').getByRole('link').nth(2).hover();
  await shot(page, 'AC8');

  await cookie(page, 'locale', 'ru');
  await size(page, 360);
  await page.goto('/notifications');
  await ready(page);
  await shot(page, 'AC7-360');
  await size(page, 1920);
  await shot(page, 'AC7-1920');

  await cookie(page, 'locale', 'en');
  await size(page, 1280);
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Language' }).click();
  await page.getByRole('menuitemradio', { name: 'Русский' }).click();
  await expect(main(page).getByRole('link', { name: 'Найти людей' })).toBeVisible();
  await shot(page, 'AC10');
  await page.reload();
  await ready(page);
  await shot(page, 'AC11');

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await ready(page);
  await shot(page, 'AC13');
  await page.getByRole('button', { name: 'Тема' }).click();
  await page.getByRole('menuitemradio', { name: 'Светлая' }).click();
  await page.waitForTimeout(400);
  await shot(page, 'AC14');
  await page.getByRole('button', { name: 'Тема' }).click();
  await page.getByRole('menuitemradio', { name: 'Тёмная' }).click();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await ready(page);
  await shot(page, 'AC15');
  await page.getByRole('button', { name: 'Тема' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, 'AC16');
});

test('empty screens with the real server', async ({ page }) => {
  await size(page, 1280);
  for (const section of sections) {
    await page.goto(section.path);
    await ready(page);
    await shot(page, `AC18-${section.path.slice(1) || 'home'}`);
  }
  await page.goto('/');
  await main(page).getByRole('link', { name: 'Find people' }).click();
  await expect(page).toHaveURL('/search');
  await ready(page);
  await shot(page, 'AC19');
});

test('loading, errors, offline', async ({ page, context }) => {
  await size(page, 1280);
  let mode: 'hold' | 'ok' | 'fail' = 'hold';
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/api/health', async (route) => {
    if (mode === 'hold') await held;
    if (mode === 'fail') return route.fulfill({ status: 503, json: {} });
    await route.continue();
  });
  await page.goto('/');
  await expect(main(page).getByRole('status')).toBeVisible();
  await shot(page, 'AC17');
  mode = 'ok';
  release();
  await ready(page);
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await expect(page.getByRole('alert').first()).toBeVisible();
  await shot(page, 'AC22');
  await page.getByRole('alert').getByRole('button').click();
  await page.waitForTimeout(500);
  await shot(page, 'AC23');
  await context.setOffline(false);
  await expect(page.getByRole('button', { name: 'Try again' })).toBeHidden();
  await shot(page, 'AC24');

  mode = 'fail';
  await page.goto('/reels');
  await expect(main(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await shot(page, 'AC20');
  mode = 'ok';
  await main(page).getByRole('button', { name: 'Try again' }).click();
  await ready(page);
  await shot(page, 'AC21');
  mode = 'fail';
  await page.goto('/explore');
  await expect(main(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await context.setOffline(true);
  mode = 'ok';
  await context.setOffline(false);
  await ready(page);
  await shot(page, 'AC25');
});

test('not found and crash', async ({ page }) => {
  await size(page, 1280);
  await page.goto('/no-such-page');
  await shot(page, 'AC26');
  await page.getByRole('link', { name: 'Go to Home' }).click();
  await expect(page).toHaveURL('/');
  await expect(main(page).getByRole('link', { name: 'Find people' })).toBeVisible();
  await ready(page);
  await shot(page, 'AC27');
  await page.goto('/broken');
  await expect(main(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await shot(page, 'AC28');
  await page.evaluate(() => Object.assign(window, { fixed: true }));
  await main(page).getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('The section works')).toBeVisible();
  await shot(page, 'AC29');
});
