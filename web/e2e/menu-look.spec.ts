import { chooseInMore, expect, pickInMore, prefer, test, webUrl, type Page } from './fixtures';
import { bell, withNumber } from './notifications';
import { png } from './pictures';
import { sections } from './sections';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const link = (page: Page, name: string) => menu(page).getByRole('link', { name });
const more = (page: Page) => page.getByRole('button', { name: /^(More|Ещё)$/ });
const list = (page: Page) => page.getByRole('menu');
const putAvatar = (page: Page, side: number) =>
  page.request.put(`${webUrl}/api/avatar`, { data: png(side, side), headers: { 'Content-Type': 'image/png' } });

test('[033-AC1] [033-AC2] every section has its icon, and only the open one is filled', async ({ page }) => {
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const section of sections.filter(({ en }) => en !== 'Notifications' || width === 1280)) {
      await page.goto(section.path);
      await expect(link(page, section.en)).toHaveAttribute('aria-current', 'page');
      await expect(menu(page).locator('[data-filled="true"]')).toHaveCount(1);
      await expect(link(page, section.en).locator('[data-filled="true"]')).toBeVisible();
    }
  }
});

test('[033-AC3] «Profile» has a figure, then the own photo as soon as it is chosen', async ({ page }) => {
  await page.goto('/profile');
  await expect(link(page, 'Profile').locator('svg')).toBeVisible();
  await expect(link(page, 'Profile').locator('img')).toHaveCount(0);

  await putAvatar(page, 200);
  await page.reload();
  const photo = link(page, 'Profile').locator('img');
  await expect(photo).toBeVisible();
  const before = (await photo.getAttribute('src'))!.split('?')[0];

  await page.getByRole('main').getByRole('link', { name: 'Edit profile' }).first().click();
  await expect(page).toHaveURL(/\/settings\/profile$/);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Change photo' }).click();
  await (await chooser).setFiles({ name: 'new.png', mimeType: 'image/png', buffer: png(300, 300) });
  await expect.poll(async () => (await photo.getAttribute('src'))?.split('?')[0]).not.toBe(before);
});

test('[033-AC4] new notifications are a red point, screen readers hear the number', async ({ page }) => {
  await page.route('**/api/chats/news', (route) => route.fulfill({ json: { unread: 4, mark: 0, notifications: 7 } }));
  await page.goto('/search');
  await expect(bell(page)).toHaveAccessibleName(withNumber(7));
  await expect(bell(page).locator('[data-dot]')).toBeVisible();
  await expect(bell(page).getByText('7', { exact: true })).toHaveCount(0);
  await expect(link(page, 'Messages').getByText('4', { exact: true })).toBeVisible();
});

test('[033-AC5] «More» has the rows of the picture, with icons', async ({ page, account }) => {
  for (const [locale, rows] of [
    ['en', ['Settings', 'Your activity', 'Saved', 'Switch appearance', 'Language', 'Report a problem', 'Switch accounts', 'Log out']],
    ['ru', ['Настройки', 'Ваши действия', 'Сохранённое', 'Переключить режим', 'Язык', 'Сообщить о проблеме', 'Переключение между аккаунтами', 'Выйти']],
  ] as const) {
    await prefer(page.request, { locale });
    await page.goto('/reels');
    await more(page).click();
    await expect(list(page).getByRole('menuitem')).toHaveText([...rows]);
    for (const [i, row] of rows.entries()) await expect(list(page).getByRole('menuitem', { name: row }).locator('svg').first()).toBeVisible({ visible: i < rows.length - 2 });
    await expect(list(page)).not.toContainText(account!.username);
  }
});

test('[033-AC6] «Saved» leads to the saved posts', async ({ page, account }) => {
  await page.goto('/reels');
  await more(page).click();
  await list(page).getByRole('menuitem', { name: 'Saved' }).click();
  await expect(page).toHaveURL(`/${account!.username}/saved`);
  await expect(list(page)).toHaveCount(0);
});

test('[033-AC7] appearance and language open in the same window, «Back» returns the rows, from the keyboard too', async ({ page }) => {
  // without the answer about the account there is no «Saved» yet
  const account = page.waitForResponse('**/api/account');
  await page.goto('/reels');
  await account;
  await more(page).focus();
  await page.keyboard.press('Enter');
  await expect(list(page).getByRole('menuitem', { name: 'Settings' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(list(page).getByRole('menuitem', { name: 'Your activity' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(list(page).getByRole('menuitem', { name: 'Saved' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(list(page).getByRole('menuitem', { name: 'Switch appearance' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(list(page).getByRole('menuitem')).toHaveText(['Back']);
  await expect(list(page).getByRole('menuitem', { name: 'Back' })).toBeFocused();
  await expect(list(page).getByRole('menuitemradio')).toHaveText(['Light', 'Dark', 'Device']);

  for (const name of ['Light', 'Dark']) {
    await page.keyboard.press('ArrowDown');
    await expect(list(page).getByRole('menuitemradio', { name })).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(list(page)).toBeVisible();

  await list(page).getByRole('menuitem', { name: 'Back' }).click();
  await expect(list(page).getByRole('menuitem', { name: 'Switch appearance' })).toBeFocused();
  await pickInMore(page, 'Русский');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');

  // the next time it begins with the rows
  await page.keyboard.press('Escape');
  await more(page).click();
  await expect(list(page).getByRole('menuitem')).toHaveCount(8);
});

test('[033-AC8] a choice that failed is said on the page where it was made', async ({ page }) => {
  await page.route('**/api/account', (route) => (route.request().method() === 'PATCH' ? route.fulfill({ status: 500 }) : route.continue()));
  await page.goto('/reels');
  await more(page).click();
  await pickInMore(page, 'Dark');
  await expect(list(page).getByRole('alert')).toBeVisible();
  await expect(list(page).getByRole('menuitemradio')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await page.unroute('**/api/account');
  await chooseInMore(page, 'Dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
