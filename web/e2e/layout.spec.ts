import { expect, test, type Locator, type Page } from '@playwright/test';
import { sections } from './sections';

const height = 800;
const names = sections.map((s) => s.en);
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height });
  await page.goto('/');
}

async function box(locator: Locator) {
  const result = await locator.boundingBox();
  if (!result) throw new Error('not on the screen');
  return result;
}

// the links of the menu, with their names in order
async function expectLinks(page: Page, expected: readonly string[]) {
  const links = menu(page).getByRole('link');
  await expect(links).toHaveCount(expected.length);
  for (const [i, name] of expected.entries()) await expect(links.nth(i)).toHaveAccessibleName(name);
}

async function expectLabels(page: Page, shown: boolean) {
  for (const link of await menu(page).getByRole('link').all()) {
    const label = await box(link.locator('span'));
    expect(label.width > 1).toBe(shown);
  }
}

async function expectSwitchersAt(page: Page, edge: 'top' | 'bottom') {
  for (const name of ['Language', 'Theme']) {
    const { y } = await box(page.getByRole('button', { name }));
    expect(edge === 'top' ? y < 80 : y > height - 120).toBe(true);
  }
}

test('[001-AC4] under 768 px: six icons below, name, notifications and switchers above', async ({ page }) => {
  for (const width of [360, 767]) {
    await open(page, width);

    await expectLinks(page, names.filter((name) => name !== 'Notifications'));
    await expectLabels(page, false);
    expect((await box(menu(page))).y).toBeGreaterThan(height - 80);

    const top = page.getByRole('banner');
    await expect(top.getByText('Instagram')).toBeVisible();
    await expect(top.getByRole('link', { name: 'Notifications' })).toBeVisible();
    await expectSwitchersAt(page, 'top');
  }
});

test('[001-AC5] from 768 to 1279 px: a narrow column of icons', async ({ page }) => {
  for (const width of [768, 1279]) {
    await open(page, width);

    await expectLinks(page, names);
    await expectLabels(page, false);
    const column = await box(menu(page));
    expect(column.x).toBeLessThan(20);
    expect(column.width).toBeLessThan(90);

    const logo = page.getByRole('img', { name: 'Instagram' });
    await expect(logo).toBeVisible();
    await expect(page.getByTitle('Instagram', { exact: true })).toBeVisible();
    expect((await box(logo)).y).toBeLessThan(80);
    await expectSwitchersAt(page, 'bottom');
  }
});

test('[001-AC6] from 1280 px: a column with the name and labels', async ({ page }) => {
  for (const width of [1280, 1920]) {
    await open(page, width);

    await expectLinks(page, names);
    await expectLabels(page, true);
    expect((await box(menu(page))).x).toBeLessThan(20);
    const name = page.getByText('Instagram', { exact: true }).filter({ visible: true });
    await expect(name).toBeVisible();
    expect((await box(name)).y).toBeLessThan(80);
    await expectSwitchersAt(page, 'bottom');
  }
});

test('[001-AC8] every icon has the name of its section, on hover and for screen readers', async ({ page }) => {
  for (const width of [360, 800]) {
    for (const language of ['en', 'ru'] as const) {
      await page.context().addCookies([{ name: 'locale', value: language, url: 'http://localhost:3100' }]);
      await open(page, width);

      for (const section of sections) {
        const link = page.getByRole('link', { name: section[language], exact: true });
        await expect(link).toHaveAttribute('title', section[language]);
      }
    }
  }
});
