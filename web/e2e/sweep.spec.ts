import { expect, prefer, test, type Locator, type Page } from './fixtures';
import { lowContrast } from './contrast';
import { sections } from './sections';

const account = '**/api/account';
const answer = { username: 'anna', locale: 'en', theme: 'device' };
const widths = [360, 414, 767, 768, 1024, 1279, 1280, 1920];

async function setCookie(page: Page, name: 'locale' | 'theme', value: string) {
  await prefer(page.request, { [name]: value });
}

async function openSection(page: Page, path: string) {
  await page.goto(path);
  // the empty screen is the one with the most text
  await expect(page.getByRole('main').getByRole('link')).toBeVisible();
}

test('[001-AC7] no screen scrolls sideways from 360 to 1920 px', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(account, (route) => route.fulfill({ status: 200, json: answer }));

  for (const language of ['en', 'ru']) {
    await setCookie(page, 'locale', language);

    for (const section of sections) {
      await openSection(page, section.path);

      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(extra, `${section.path} ${language} ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  }
});

test('[001-AC16] every text is readable in both themes', async ({ page }) => {
  test.setTimeout(120_000);
  let up = true;
  await page.route(account, (route) => route.fulfill(up ? { status: 200, json: answer } : { status: 503, json: {} }));
  const check = async (screen: string) => expect(await lowContrast(page), screen).toEqual([]);

  const checkHovered = async (button: Locator, screen: string) => {
    await button.hover();
    // wait for the colour to finish changing
    await page.waitForTimeout(200);
    await check(screen);
  };

  // the checker must be able to fail: pale grey on white is found
  await page.goto('/no-such-page');
  await page.evaluate(() => {
    const pale = Object.assign(document.createElement('p'), { textContent: 'pale', style: 'color:#bbb;background:#fff' });
    document.body.append(pale);
  });
  expect(await lowContrast(page)).toEqual(['1.92 "pale"']);

  for (const theme of ['light', 'dark']) {
    await setCookie(page, 'theme', theme);

    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      up = true;

      for (const section of sections) {
        await openSection(page, section.path);
        await check(`${section.path} ${theme} ${width}`);
        await checkHovered(page.getByRole('main').getByRole('link'), `hovered button of ${section.path} ${theme} ${width}`);
      }

      await page.getByRole('button', { name: 'Language' }).click();
      await expect(page.getByRole('menu')).toBeVisible();
      // wait for the menu to finish appearing
      await page.waitForTimeout(300);
      await check(`language menu ${theme} ${width}`);
      await page.keyboard.press('Escape');

      await page.context().setOffline(true);
      await expect(page.getByRole('alert').first()).toBeVisible();
      await check(`offline ${theme} ${width}`);
      await page.context().setOffline(false);

      up = false;
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      await check(`load error ${theme} ${width}`);

      await page.goto('/no-such-page');
      await check(`not found ${theme} ${width}`);
      await page.goto('/broken');
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      await check(`crash ${theme} ${width}`);
    }
  }
});
