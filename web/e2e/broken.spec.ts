import { expect, test } from '@playwright/test';

const crash = 'Something went wrong';

test('[001-AC26] an address that does not exist says so in the chosen language', async ({ page }) => {
  for (const [language, text, action] of [
    ['en', 'Page not found', 'Go to Home'],
    ['ru', 'Страница не найдена', 'На главную'],
  ] as const) {
    await page.context().addCookies([{ name: 'locale', value: language, url: 'http://localhost:3100' }]);

    const response = await page.goto('/no-such-page');

    expect(response?.status()).toBe(404);
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByRole('link', { name: action })).toBeVisible();
  }
});

test('[001-AC27] «Go to Home» opens Home', async ({ page }) => {
  await page.goto('/no-such-page');

  await page.getByRole('link', { name: 'Go to Home' }).click();

  await expect(page).toHaveURL('/');
});

// /broken exists only in the test build (E2E=1) and fails until the test fixes it
test('[001-AC28] a section that breaks says so, and the menu keeps working', async ({ page }) => {
  await page.goto('/broken');

  await expect(page.getByRole('main').getByText(crash)).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: 'Try again' })).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Search' }).click();
  await expect(page).toHaveURL('/search');
  await expect(page.getByText(crash)).toBeHidden();
});

test('[001-AC29] «Try again» shows the section again without reloading the page', async ({ page }) => {
  await page.goto('/broken');
  await expect(page.getByText(crash)).toBeVisible();
  await page.evaluate(() => Object.assign(window, { fixed: true, notReloaded: true }));

  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(page.getByText('The section works')).toBeVisible();
  expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true);
});
