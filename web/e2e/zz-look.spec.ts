import { expect, test, prefer, webUrl } from './fixtures';
import { otherPerson } from './reactions';

const out = '../changes/035-profile-and-settings/evidence';

test.skip(process.env.CAPTURE_035 !== '1', 'Set CAPTURE_035=1 to refresh the pictures of 035.');

test('[035-AC17] profile and settings evidence on a phone and a computer', async ({ page, account, playwright }) => {
  test.setTimeout(90_000);
  await prefer(page.request, { locale: 'ru', theme: 'dark' });
  expect((await page.request.patch(`${webUrl}/api/profiles`, { data: { name: 'Анна', website: 'example.com/anna' } })).ok()).toBe(true);
  const friend = await otherPerson(playwright);
  expect((await friend.request.put(`${webUrl}/api/profiles/${account!.username}/follow`)).ok()).toBe(true);

  for (const [name, width] of [['phone', 375], ['wide', 1440]] as const) {
    await page.setViewportSize({ width, height: 900 });
    for (const [file, path] of [['profile', '/profile'], ['settings', '/settings'], ['form', '/settings/profile'], ['privacy', '/settings/privacy'], ['close-friends', '/settings/close-friends'], ['look', '/settings/look']] as const) {
      if (name === 'wide' && file === 'form') continue;
      await page.goto(path);
      const main = page.getByRole('main');
      await expect(main.getByRole('heading').first()).toBeVisible();
      await expect(main.getByRole('status', { name: 'Загрузка' })).toHaveCount(0);
      if (file === 'form' || (file === 'settings' && name === 'wide')) await expect(main.getByRole('textbox', { name: 'Имя', exact: true })).toHaveValue('Анна');
      if (file === 'privacy') await expect(main.getByRole('switch', { name: 'Закрытый аккаунт' })).toBeVisible();
      if (file === 'close-friends') await expect(main.getByRole('link', { name: friend.username, exact: true })).toBeVisible();
      if (file === 'look') await expect(main.getByRole('radio', { name: 'Русский' })).toBeChecked();
      if (file === 'profile' && name === 'wide') {
        await page.locator('main header button').first().hover();
        await expect(main.locator('[data-camera]')).toHaveCSS('opacity', '1');
      }
      await page.screenshot({ path: `${out}/${name}-${file}.png`, animations: 'disabled' });
      if (file !== 'profile') continue;
      await page.locator('main header button[aria-haspopup=menu]').click();
      await expect(page.getByRole('menuitem')).toHaveCount(3);
      await page.screenshot({ path: `${out}/${name}-gear.png`, animations: 'disabled' });
    }
  }
});
