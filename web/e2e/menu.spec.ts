import { expect, test, type Page } from './fixtures';
import { bell, panel } from './notifications';
import { sections } from './sections';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const link = (page: Page, name: string) => menu(page).getByRole('link', { name, exact: true });

test('[001-AC1] every section leads to all the others', async ({ page }) => {
  // 36 page loads, each with a check of the session
  test.setTimeout(90_000);
  for (const from of sections) {
    for (const to of sections) {
      await page.goto(from.path);
      await link(page, to.en).click();
      await expect(page).toHaveURL(to.path);
    }
  }
});

test('[001-AC2] the browser tab says «Insta Clone» in every section', async ({ page }) => {
  for (const section of sections) {
    await page.goto(section.path);
    await expect(page).toHaveTitle('Insta Clone');
  }
});

test('[001-AC3] the open section, and only it, is marked in the menu', async ({ page }) => {
  await page.goto('/');

  for (const section of sections) {
    await link(page, section.en).click();
    await expect(page).toHaveURL(section.path);

    const marked = menu(page).locator('[aria-current="page"]');
    await expect(marked).toHaveCount(1);
    await expect(marked).toHaveAccessibleName(section.en);
  }
});

const column = (page: Page) => page.locator('.menu > div');
const label = (page: Page, name: string) => link(page, name).locator('span').first();
const place = async (page: Page) => {
  const { x, y, width } = (await page.getByRole('main').boundingBox())!;
  return { x, y, width };
};
const widthOf = async (page: Page) => (await column(page).boundingBox())!.width;
const isOpen = async (page: Page, open: boolean) => {
  await expect.poll(() => widthOf(page)).toBe(open ? 240 : 72);
};

test('[032-AC1] [032-AC2] the menu is icons in every section, and the mouse opens it above the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const section of sections) {
    await page.goto(section.path);
    await page.mouse.move(900, 500);
    await isOpen(page, false);
    expect((await label(page, 'Home').boundingBox())!.width).toBeLessThanOrEqual(1);
    const before = await place(page);
    expect(before.x).toBe(72);

    await link(page, 'Home').hover();
    await isOpen(page, true);
    expect((await label(page, 'Home').boundingBox())!.width).toBeGreaterThan(20);
    expect(await place(page)).toEqual(before);
    await page.mouse.move(900, 500);
    await isOpen(page, false);
  }
});

test('[032-AC2] Tab opens the menu too, and leaving it closes', async ({ page }) => {
  await page.goto('/profile');
  await isOpen(page, false);

  await page.keyboard.press('Tab');
  await expect(link(page, 'Home')).toBeFocused();
  await isOpen(page, true);

  await page.getByRole('button', { name: 'More', exact: true }).focus();
  await page.keyboard.press('Tab');
  await isOpen(page, false);
});

test('[032-AC3] the menu stays open while the list «More» is open', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menu')).toBeVisible();

  await page.mouse.move(900, 300);
  await isOpen(page, true);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('[032-AC4] under 768 px there is no column', async ({ page }) => {
  await page.setViewportSize({ width: 767, height: 800 });
  await page.goto('/');

  await expect(menu(page)).toHaveCount(1);
  await expect(column(page)).toBeHidden();
  expect((await place(page)).x).toBe(0);
});

test('[032-AC2] the menu opens above the panel of notifications, which stands beside the narrow menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/search');
  await bell(page).click();
  await expect(panel(page)).toBeVisible();
  await page.mouse.move(900, 500);
  await isOpen(page, false);
  expect((await panel(page).boundingBox())!.x).toBe(72);

  await link(page, 'Home').hover();
  await isOpen(page, true);
  // at a place that belongs to both
  expect(await column(page).evaluate((menu) => menu.contains(document.elementFromPoint(200, 300)))).toBe(true);
  expect((await panel(page).boundingBox())!.x).toBe(72);
});
