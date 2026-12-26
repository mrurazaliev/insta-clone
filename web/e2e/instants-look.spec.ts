import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { expect, prefer, test, type Page } from './fixtures';
import { addFriend, choosePhoto, follow, sendInstant } from './instants';
import { png } from './pictures';
import { otherPerson } from './reactions';

const widths = [360, 414, 767, 768, 1024, 1280, 1920];

async function look(page: Page, screen: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `${screen} ${width}px`).toBeLessThanOrEqual(0);
  }
  await page.waitForTimeout(200);
  expect(await lowContrast(page), screen).toEqual([]);
}

for (const [language, t] of Object.entries({ en, ru })) {
  test(`[015-AC16] in ${language} every screen is readable in both themes, nothing scrolls sideways from 360 to 1920 px`, async ({ page, account, playwright }) => {
    test.setTimeout(90_000);
    const anna = await otherPerson(playwright);
    await follow(anna.request, account!.username);
    await follow(page.request, anna.username);
    await addFriend(anna.request, account!.username);
    await prefer(page.request, { locale: language });

    for (const theme of ['light', 'dark']) {
      await prefer(page.request, { theme });
      for (let i = 0; i < 2; i++) await sendInstant(anna.request);
      await page.goto(`/${account!.username}/close-friends`);
      await expect(page.getByRole('main').getByRole('button', { name: t['instant.add'], exact: true })).toBeVisible();
      await look(page, `close friends ${theme}`);

      await page.goto('/messages');
      const circle = page.getByRole('main').getByRole('list', { name: t['instant.list'] }).getByRole('button');
      await expect(circle).toBeVisible();
      await look(page, `messages ${theme}`);

      await page.getByRole('main').getByRole('button', { name: t['instant.new'], exact: true }).click();
      const window = page.getByRole('dialog', { name: t['instant.new'] });
      await window.locator('input[type="file"]').first().setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') });
      await expect(window.getByRole('alert')).toBeVisible();
      await window.locator('input[type="file"]').first().setInputFiles({ name: 'long.png', mimeType: 'image/png', buffer: png(40, 400) });
      await expect(window.getByRole('img')).toBeVisible();
      await look(page, `new Instant ${theme}`);
      await expect(window.getByRole('button', { name: t['chat.send'], exact: true })).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');

      await circle.click();
      await expect(page.getByRole('button', { name: t['instant.next'] })).toBeVisible();
      await look(page, `opened ${theme}`);
      await page.getByRole('button', { name: t['instant.next'] }).click();
      await expect(page.getByRole('button', { name: t['instant.next'] })).toHaveCount(0);
      await page.keyboard.press('Escape');
    }
  });
}

test('[015-AC16] everything works from the keyboard', async ({ page, account, playwright }) => {
  const anna = await otherPerson(playwright);
  await follow(anna.request, account!.username);
  await follow(page.request, anna.username);
  await addFriend(anna.request, account!.username);
  for (let i = 0; i < 2; i++) await sendInstant(anna.request);
  const press = async (name: string | RegExp, role: 'button' | 'link' = 'button') => {
    await expect(page.getByRole(role, { name })).toBeEnabled();
    await page.getByRole(role, { name }).focus();
    await page.keyboard.press('Enter');
  };

  await page.goto(`/${account!.username}/close-friends`);
  await press(/^Add$/);
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeVisible();

  await page.goto('/messages');
  await press(/^New Instants from/);
  await press('Next Instant');
  await expect(page.getByRole('button', { name: 'Next Instant' })).toHaveCount(0);
  await expect(page.getByRole('dialog').getByRole('img', { name: /^Instant from/ })).toBeVisible();
  await page.keyboard.press('Escape');
  // the circle is gone, so the focus is in the page
  await expect(page.getByRole('main')).toBeFocused();

  await press('New Instant');
  await choosePhoto(page);
  await page.getByRole('radio', { name: 'Close friends' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Mutual follows' })).toBeChecked();
  await press(/^Send$/);
  await expect(page.getByRole('main').getByRole('status').filter({ hasText: 'Instant sent' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New Instant', exact: true })).toBeFocused();
});
