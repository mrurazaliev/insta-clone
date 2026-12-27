import { readFileSync } from 'node:fs';
import { newPerson } from './chats';
import { lowContrast } from './contrast';
import { expect, test, webUrl, type Page } from './fixtures';
import { follow } from './instants';
import { tabTo } from './keyboard';
import { fails } from './private';

// the sound itself does not matter here: two seconds of a beep stand for every melody
const sound = readFileSync('../backend/test/voices/voice.mp4');
const main = (page: Page) => page.getByRole('main');
const face = (page: Page, text: string) => main(page).getByRole('list', { name: 'Notes' }).getByRole('button').filter({ hasText: text });
const dialog = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name });
const list = (page: Page) => dialog(page, 'Add music');
const button = (place: ReturnType<typeof dialog>, name: string) => place.getByRole('button', { name, exact: true });

test.beforeEach(({ page }) => page.route('**/music/*.m4a', (route) => route.fulfill({ body: sound, contentType: 'audio/mp4' })));

async function openList(page: Page) {
  await page.goto('/messages');
  await face(page, 'Your note').click();
  await button(dialog(page, 'New note'), 'Add music').click();
}

test('[037-AC12] [037-AC13] a melody is found, listened to, added, and plays for another only when pressed', async ({ page, account, browser }) => {
  await openList(page);
  await expect(list(page).getByRole('listitem').first()).toContainText('0:30');
  await list(page).getByRole('searchbox', { name: 'Search music' }).fill('nothing like this');
  await expect(list(page).getByText('Nothing found')).toBeVisible();
  await list(page).getByRole('searchbox').fill('macleod');
  await expect(list(page).getByRole('listitem').filter({ hasText: 'Carefree' })).toBeVisible();
  await expect(list(page).getByRole('listitem').filter({ hasText: 'Bright New Day' })).toHaveCount(0);
  await expect(list(page).getByRole('link', { name: 'Authors and licences' })).toHaveAttribute('href', '/music/CREDITS.txt');

  // one at a time
  await button(list(page), 'Play: Carefree').click();
  await expect(button(list(page), 'Pause: Carefree')).toBeVisible();
  await button(list(page), 'Play: Hyperfun').click();
  await expect(button(list(page), 'Pause: Hyperfun')).toBeVisible();
  await expect(button(list(page), 'Play: Carefree')).toBeVisible();

  await list(page).getByRole('button', { name: /^Carefree/ }).click();
  await expect(list(page)).toHaveCount(0);
  const window = dialog(page, 'New note');
  await expect(window.getByText('Carefree · Kevin MacLeod')).toBeVisible();
  await button(window, 'Remove music').click();
  await expect(button(window, 'Share')).toBeDisabled();
  await button(window, 'Add music').click();
  await list(page).getByRole('button', { name: /^Carefree/ }).click();
  await button(window, 'Share').click();
  await expect(face(page, 'Carefree')).toBeVisible();

  const boris = await newPerson(browser);
  await follow(page.request, boris.username);
  await follow(boris.request, account!.username);
  const his = await boris.context.newPage();
  await his.route('**/music/*.m4a', (route) => route.fulfill({ body: sound, contentType: 'audio/mp4' }));
  let asked = 0;
  his.on('request', (request) => request.url().includes('/music/') && asked++);
  await his.goto('/messages');
  await face(his, 'Carefree').click();
  const open = dialog(his, account!.username);
  await expect(button(open, 'Play: Carefree')).toBeVisible();
  expect(asked).toBe(0);
  await button(open, 'Play: Carefree').click();
  await expect(button(open, 'Pause: Carefree')).toBeVisible();
  await button(open, 'Pause: Carefree').click();
  await expect(button(open, 'Play: Carefree')).toBeVisible();
});

test('[037-AC12] [037-AC15] a list or a melody that failed says so', async ({ page }) => {
  await page.route('**/api/songs', (route) => route.fulfill(fails));
  await openList(page);
  await expect(list(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.unroute('**/api/songs');
  await list(page).getByRole('button', { name: 'Try again' }).click();
  await page.unroute('**/music/*.m4a');
  await page.route('**/music/*.m4a', (route) => route.fulfill({ status: 404 }));
  await button(list(page), 'Play: Carefree').click();
  await expect(list(page).getByRole('alert')).toBeVisible();
  await expect(button(list(page), 'Play: Carefree')).toBeVisible();
});

test('[037-AC16] the music by keyboard, on a phone, in both themes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await openList(page);
    await expect(list(page).getByRole('listitem').first()).toBeVisible();
    expect(await lowContrast(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    for (const each of await list(page).getByRole('button').all()) expect((await each.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/note-music-${colorScheme}.png` });
  }
  const first = list(page).getByRole('button', { name: /^Amazing Plan/ });
  await tabTo(page, first);
  await page.keyboard.press('Enter');
  const forFinger = async (window: ReturnType<typeof dialog>) => {
    for (const each of await window.getByRole('button').all()) {
      const { width, height } = (await each.boundingBox())!;
      expect([await each.getAttribute('aria-label'), Math.min(width, height) >= 44]).toEqual([await each.getAttribute('aria-label'), true]);
    }
  };
  await expect(dialog(page, 'New note').getByText('Amazing Plan · Kevin MacLeod')).toBeVisible();
  await expect(list(page)).toHaveCount(0);
  await forFinger(dialog(page, 'New note'));
  await button(dialog(page, 'New note'), 'Share').click();
  await face(page, 'Amazing Plan').click();
  await expect(button(dialog(page, 'Your note'), 'Play: Amazing Plan')).toBeVisible();
  await forFinger(dialog(page, 'Your note'));
});

test('[037-AC13] every melody of the list has its file and stands in the credits', async ({ page }) => {
  await page.unroute('**/music/*.m4a');
  const { songs } = (await (await page.request.get(`${webUrl}/api/songs`)).json()) as { songs: { id: string; title: string; author: string }[] };
  const credits = await (await page.request.get(`${webUrl}/music/CREDITS.txt`)).text();
  let bytes = 0;
  for (const { id, title, author } of songs) {
    const file = await page.request.get(`${webUrl}/music/${id}.m4a`);
    expect([id, file.status(), file.headers()['content-type']]).toEqual([id, 200, 'audio/mp4']);
    bytes += (await file.body()).length;
    expect(credits).toContain(`${title} by ${author}`);
  }
  expect(bytes).toBeLessThan(10 * 1024 * 1024);
});
