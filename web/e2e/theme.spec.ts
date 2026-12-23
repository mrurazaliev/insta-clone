import { expect, test, type Page } from '@playwright/test';

const white = 'rgb(255, 255, 255)';
const black = 'rgb(0, 0, 0)';

const background = (page: Page) => page.locator('body');

async function choose(page: Page, name: 'Light' | 'Dark' | 'Device') {
  await page.getByRole('button', { name: 'Theme' }).click();
  await page.getByRole('menuitemradio', { name, exact: true }).click();
}

test('[001-AC13] with no choice, or «Device», the site follows the device theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(background(page)).toHaveCSS('background-color', white);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(background(page)).toHaveCSS('background-color', black);

  await choose(page, 'Light');
  await choose(page, 'Device');
  await expect(background(page)).toHaveCSS('background-color', black);
});

test('[001-AC14] each of the three choices changes the colours without a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/reels');
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  await choose(page, 'Dark');
  await expect(background(page)).toHaveCSS('background-color', black);
  await choose(page, 'Light');
  await expect(background(page)).toHaveCSS('background-color', white);
  await choose(page, 'Dark');
  await choose(page, 'Device');
  await expect(background(page)).toHaveCSS('background-color', white);

  expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true);
});

test('[001-AC15] the chosen theme is in the page from the first paint', async ({ page, browser }) => {
  for (const [name, device, colour] of [
    ['Dark', 'light', black],
    ['Light', 'dark', white],
  ] as const) {
    await page.goto('/');
    await choose(page, name);

    // without JavaScript only what the server sent is on the screen
    const context = await browser.newContext({
      javaScriptEnabled: false,
      colorScheme: device,
      storageState: await page.context().storageState(),
    });
    const second = await context.newPage();
    await second.goto('/profile');

    await expect(background(second)).toHaveCSS('background-color', colour);
    await context.close();
  }
});
