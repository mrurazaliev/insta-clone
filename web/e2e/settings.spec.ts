import type { Locator } from '@playwright/test';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { otherPerson } from './reactions';
import { editProfile, field, part, save, saved, settingsList } from './settings';

const main = (page: Page) => page.getByRole('main');
const question = (page: Page) => page.getByRole('alertdialog');
const heading = (page: Page, name: string) => main(page).getByRole('heading', { name, level: 1 });
const box = async (place: Locator) => (await place.boundingBox())!;

test('[035-AC6] the list stands at the left and the open part beside it, first the editing of the profile', async ({ page }) => {
  await page.goto('/settings');
  await expect(settingsList(page).getByRole('link')).toHaveText(['Edit profile', 'Account privacy', 'Close friends', 'Language and theme']);
  await expect(heading(page, 'Edit profile')).toBeVisible();
  await expect(part(page, 'Edit profile')).toHaveAttribute('aria-current', 'page');
  const [list, form] = [await box(settingsList(page)), await box(main(page).locator('form'))];
  expect(list.x + list.width).toBeLessThanOrEqual(form.x);

  for (const [name, title] of [['Account privacy', 'Account privacy'], ['Close friends', 'Close friends'], ['Language and theme', 'Language and theme']] as const) {
    await part(page, name).click();
    await expect(heading(page, title)).toBeVisible();
    await expect(settingsList(page)).toBeVisible();
  }
});

test('[035-AC7] a phone shows the list, then a part with the way back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/settings');
  await expect(settingsList(page)).toBeVisible();
  await expect(main(page).locator('form')).toBeHidden();

  await part(page, 'Account privacy').click();
  await expect(heading(page, 'Account privacy')).toBeVisible();
  await expect(settingsList(page)).toBeHidden();

  await main(page).getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(settingsList(page)).toBeVisible();
});

test('[035-AC8] [035-AC9] the profile is edited in the settings, and it says that it is saved', async ({ page, account }) => {
  await page.goto('/profile');
  await editProfile(page).click();
  await expect(page).toHaveURL('/settings/profile');
  await expect(main(page).locator('form').getByText(account!.username, { exact: true })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Change photo' })).toBeVisible();

  await field(page, 'Name').fill('Anna');
  await field(page, 'Website').fill(' example.com/anna ');
  await field(page, 'Bio').fill('By the sea');
  await page.keyboard.press('Tab');
  await save(page);

  await expect(saved(page)).toBeVisible();
  await expect(page).toHaveURL('/settings/profile');
  await expect(field(page, 'Website')).toHaveValue('https://example.com/anna');
  await field(page, 'Name').fill('Anna P');
  await expect(saved(page)).toHaveCount(0);
});

test('[035-AC10] what is not saved is asked about before leaving', async ({ page }) => {
  await page.goto('/settings/profile');
  await field(page, 'Name').fill('Anna');

  await part(page, 'Close friends').click();
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(field(page, 'Name')).toHaveValue('Anna');

  await part(page, 'Close friends').click();
  await question(page).getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL('/settings/close-friends');

  // what is saved is left without a question
  await page.goto('/settings/profile');
  await field(page, 'Name').fill('Anna');
  await save(page);
  await expect(saved(page)).toBeVisible();
  await part(page, 'Account privacy').click();
  await expect(heading(page, 'Account privacy')).toBeVisible();
});

test('[035-AC13] the language and the theme change at once and stay after a reload', async ({ page }) => {
  await page.goto('/settings/look');
  await main(page).getByRole('radio', { name: 'Dark' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await main(page).getByRole('radio', { name: 'Русский' }).check();
  await expect(heading(page, 'Язык и тема')).toBeVisible();
  await expect.poll(async () => (await (await page.request.get(`${webUrl}/api/account`)).json()).locale).toBe('ru');

  await page.reload();
  await expect(main(page).getByRole('radio', { name: 'Русский' })).toBeChecked();
  await expect(main(page).getByRole('radio', { name: 'Тёмная' })).toBeChecked();
});

test('[035-AC14] a guest logs in and comes to the same page', async ({ browser }) => {
  const guest = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  for (const path of ['/settings', '/settings/privacy']) {
    await guest.goto(`${webUrl}${path}`);
    await expect(guest).toHaveURL(`${webUrl}/login?next=${encodeURIComponent(path)}`);
  }
  await guest.context().close();
});

test('[035-AC15] the website is a link in the profile and opens in a new tab', async ({ page, account }) => {
  await page.request.patch(`${webUrl}/api/profiles`, { data: { website: 'https://example.com/anna/' } });
  await page.goto(`/${account!.username}`);
  const link = main(page).getByRole('link', { name: 'example.com/anna', exact: true });
  await expect(link).toHaveAttribute('href', 'https://example.com/anna/');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener.*nofollow/);
});

test('[035-AC16] what is not a website is not sent, and the field says why', async ({ page }) => {
  await page.goto('/settings/profile');
  let sent = 0;
  page.on('request', (request) => void (request.method() === 'PATCH' && sent++));
  for (const wrong of ['just words', 'javascript:alert(1)', 'ftp://example.com']) {
    await field(page, 'Website').fill(wrong);
    await save(page);
    await expect(field(page, 'Website')).toHaveAccessibleDescription('Enter a website address, like example.com');
  }
  expect(sent).toBe(0);
});

for (const [locale, theme] of [['en', 'light'], ['en', 'dark'], ['ru', 'light'], ['ru', 'dark']] as const) {
  test(`[035-AC17] the settings fit from 360 to 1920 px and are readable (${locale}, ${theme})`, async ({ page }) => {
    await prefer(page.request, { locale, theme });
    for (const path of ['/settings', '/settings/profile', '/settings/privacy', '/settings/close-friends', '/settings/look', '/profile']) {
      await page.goto(path);
      // Wait for the content itself: a heading can appear before its query has started.
      if (path === '/profile') await expect(main(page).locator('header')).toBeVisible();
      if (path === '/settings' || path === '/settings/profile') await expect(main(page).getByRole('textbox', { name: /^(Name|Имя)$/ })).toBeVisible();
      if (path === '/settings/privacy') await expect(main(page).getByRole('switch')).toBeVisible();
      if (path === '/settings/close-friends') await expect(main(page).getByText(/^(No followers yet|Подписчиков пока нет)$/)).toBeVisible();
      if (path === '/settings/look') await expect(main(page).getByRole('radio').first()).toBeVisible();
      await expect(main(page).getByRole('status', { name: /^(Loading|Загрузка)$/ })).toHaveCount(0);
      for (const width of [360, 375, 767, 768, 1024, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${path} ${width}`).toBe(true);
        expect(await lowContrast(page), `${path} ${width}`).toEqual([]);
      }
    }
  });
}

test('[035-AC17] on a phone of 375 px everything that is pressed is as high as a finger needs', async ({ page, account, playwright }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.request.patch(`${webUrl}/api/profiles`, { data: { website: 'example.com/anna' } });
  const friend = await otherPerson(playwright);
  await friend.request.put(`${webUrl}/api/profiles/${account!.username}/follow`);
  const tooLow = (places: Locator) =>
    places.evaluateAll((all) =>
      all
        .filter((one) => one.checkVisibility())
        // a switch and a choice are pressed by their label
        .map((one) => one.closest('label') ?? one)
        .filter((one) => one.getBoundingClientRect().height < 43.5 && getComputedStyle(one).display !== 'inline')
        .map((one) => one.ariaLabel ?? one.textContent),
    );

  for (const path of ['/profile', '/settings', '/settings/profile', '/settings/privacy', '/settings/close-friends', '/settings/look']) {
    await page.goto(path);
    await expect(main(page).getByRole('status', { name: 'Loading' })).toHaveCount(0);
    if (path === '/settings/close-friends') await expect(main(page).getByRole('button', { name: 'Add', exact: true })).toBeVisible();
    expect(await tooLow(main(page).locator('a, button, input:not([hidden])')), path).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(375);
  }

  await page.goto('/profile');
  await main(page).getByRole('button', { name: 'Profile options' }).click();
  await expect(page.getByRole('menuitem')).toHaveCount(3);
  expect(await tooLow(page.getByRole('menuitem'))).toEqual([]);
});
