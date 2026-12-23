import { expect, test, type Page } from '@playwright/test';
import { sections } from './sections';

async function chooseRussian(page: Page) {
  await page.getByRole('button', { name: 'Language' }).click();
  await page.getByRole('menuitemradio', { name: 'Русский' }).click();
}

const menuNames = (page: Page) => page.getByRole('navigation').getByRole('link').allInnerTexts();

test('[001-AC9] a first visit is in English whatever the browser language is', async ({ browser }) => {
  for (const locale of ['ru-RU', 'de-DE']) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();

    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await menuNames(page)).toEqual(sections.map((s) => s.en));
    await context.close();
  }
});

test('[001-AC10] choosing a language changes every text without a reload', async ({ page }) => {
  await page.goto('/search');
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  await chooseRussian(page);

  await expect(page.getByRole('navigation', { name: 'Главное меню' })).toBeVisible();
  expect(await menuNames(page)).toEqual(sections.map((s) => s.ru));
  await expect(page.getByRole('button', { name: 'Язык' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true);
});

test('[001-AC11] the chosen language is in the page from the first paint', async ({ page, browser }) => {
  await page.goto('/');
  await chooseRussian(page);
  await expect(page.getByRole('navigation', { name: 'Главное меню' })).toBeVisible();

  // without JavaScript only what the server sent is on the screen
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const second = await context.newPage();
  await second.goto('/profile');

  await expect(second.locator('html')).toHaveAttribute('lang', 'ru');
  expect(await menuNames(second)).toEqual(sections.map((s) => s.ru));
  await context.close();
});
