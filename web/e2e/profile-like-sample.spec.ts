import type { Locator } from '@playwright/test';
import { colourAt } from './colours';
import { picture } from './create-window';
import { createAccount, expect, test, type Page } from './fixtures';
import { green, png } from './pictures';
import { publishStory } from './stories';

const main = (page: Page) => page.getByRole('main');
const header = (page: Page) => main(page).locator('header');
const photo = (page: Page) => header(page).getByRole('button', { name: 'Change photo' });
const camera = (page: Page) => header(page).locator('[data-camera]');
const gear = (page: Page) => header(page).getByRole('button', { name: 'Profile options' });
const box = async (place: Locator) => (await place.boundingBox())!;

test('[035-AC1] a big photo, a narrow header in the middle, high buttons and a short line under the open tab', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/profile');
  expect((await box(photo(page))).width).toBeCloseTo(156, 0);
  const [head, tabs] = [await box(header(page)), await box(main(page).getByRole('link', { name: 'Posts', exact: true }).locator('..'))];
  expect(head.width).toBeLessThan(tabs.width);
  expect(head.x + head.width / 2).toBeCloseTo(tabs.x + tabs.width / 2, 0);
  const edit = await box(header(page).getByRole('link', { name: 'Edit profile' }));
  const archive = await box(header(page).getByRole('link', { name: 'View archive' }));
  expect([edit.height, archive.height]).toEqual([44, 44]);
  expect(edit.width + archive.width + 8).toBeCloseTo(head.width - 32, 0);
  const line = main(page).getByRole('link', { name: 'Posts', exact: true }).locator('span');
  expect((await box(line)).width).toBe(64);
});

test('[035-AC2] the camera is seen on my photo under the mouse and the keyboard, never on the photo of another', async ({ page, request }) => {
  await page.goto('/profile');
  await expect(camera(page)).toHaveCSS('opacity', '0');
  await photo(page).hover();
  await expect(camera(page)).toHaveCSS('opacity', '1');
  await page.mouse.move(0, 0);
  await expect(camera(page)).toHaveCSS('opacity', '0');
  for (let i = 0; i < 20 && !(await photo(page).evaluate((element) => element === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(camera(page)).toHaveCSS('opacity', '1');

  const { username } = await createAccount(request);
  await page.goto(`/${username}`);
  await expect(main(page).getByRole('heading', { name: username })).toBeVisible();
  await expect(camera(page)).toHaveCount(0);
});

test('[035-AC3] a press on my photo changes it at once; a file that does not suit is named', async ({ page }) => {
  await page.goto('/profile');
  const choose = async (file: Parameters<typeof picture>[1], name: string) => {
    const chooser = page.waitForEvent('filechooser');
    await photo(page).click();
    await (await chooser).setFiles(picture(name, file));
  };
  await choose(Buffer.from('not a photo'), 'notes.png');
  await expect(header(page).getByRole('alert')).toContainText('notes.png');

  await choose(png(300, 300, [[green]]), 'green.png');
  await expect(header(page).getByRole('alert')).toHaveCount(0);
  await expect(header(page).locator('img')).toBeVisible();
  await page.mouse.move(0, 0);
  await page.reload();
  await expect.poll(() => colourAt(header(page).locator('img'), 0.5, 0.5)).toBe('green');
});

test('[035-AC3] with Stories the photo opens them', async ({ page, account }) => {
  await publishStory(page.request);
  await page.goto('/profile');
  await expect(header(page).getByRole('button', { name: `${account!.username}'s stories` })).toBeVisible();
  await expect(photo(page)).toHaveCount(0);
});

test('[035-AC4] the gear has only what leads somewhere, and logs out', async ({ page, request }) => {
  await page.goto('/profile');
  await gear(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem')).toHaveText(['Settings and privacy', 'Notifications', 'Log out']);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/settings');

  const { username } = await createAccount(request);
  await page.goto(`/${username}`);
  await expect(main(page).getByRole('heading', { name: username })).toBeVisible();
  await expect(gear(page)).toHaveCount(0);

  await page.goto('/profile');
  // the session of the test account is used by other tests
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 204 }));
  let left = false;
  page.on('request', (request) => (left ||= /logout/.test(request.url())));
  await gear(page).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect.poll(() => left).toBe(true);
});

test('[035-AC5] the first steps are cards in a row; a narrow row is scrolled by the arrow', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/profile');
  const cards = main(page).getByRole('region', { name: 'Getting started' }).getByRole('listitem');
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) await expect(card).toBeInViewport({ ratio: 0.5 });
  expect(new Set((await Promise.all((await cards.all()).map(box))).map(({ y, height }) => `${y} ${height}`)).size).toBe(1);
  await expect(cards.first()).toContainText('Photos you share will appear on your profile.');

  await page.setViewportSize({ width: 390, height: 1200 });
  await expect(cards.last()).not.toBeInViewport({ ratio: 0.9 });
  const arrow = main(page).getByRole('region', { name: 'Getting started' }).locator('button[aria-hidden]');
  await arrow.click();
  await expect(cards.nth(1)).toBeInViewport({ ratio: 0.9 });
  await arrow.click();
  await expect(cards.last()).toBeInViewport({ ratio: 0.9 });
  // the row has come to its end, and from there it goes back to the beginning
  await expect.poll(() => cards.last().locator('..').evaluate((row) => row.scrollWidth - row.clientWidth - row.scrollLeft)).toBeLessThanOrEqual(1);
  await arrow.click();
  await expect(cards.first()).toBeInViewport({ ratio: 0.9 });
});
