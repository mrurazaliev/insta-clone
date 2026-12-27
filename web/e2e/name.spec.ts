import { fakeExplore } from './discovery';
import { expect, prefer, test, type Page } from './fixtures';
import { fakeFeed, madeUpPost } from './posts';
import { fakeReels, madeUpReel } from './reels';
import { sections } from './sections';

const original = /instagram/i;

// what is visible, the hints and what a screen reader says, and the title of the tab
async function expectNoOriginalName(page: Page) {
  await expect(page.locator('body')).not.toContainText(original);
  await expect(page.getByTitle(original)).toHaveCount(0);
  await expect(page.getByLabel(original)).toHaveCount(0);
  await expect(page.getByAltText(original)).toHaveCount(0);
  await expect(page).not.toHaveTitle(original);
}

test('[003-AC34] every section is called «Insta Clone» at any width', async ({ page }) => {
  for (const { path } of sections) {
    await page.goto(path);

    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      // the menu of a wide screen is icons only (032-AC1)
      if (width >= 768) {
        await expect(page.getByRole('img', { name: 'Insta Clone', exact: true })).toBeVisible();
        await expect(page.getByTitle('Insta Clone', { exact: true })).toBeVisible();
      } else {
        await expect(page.getByText('Insta Clone', { exact: true }).filter({ visible: true })).toHaveCount(1);
      }
    }
  }
});

for (const locale of ['en', 'ru']) {
  test(`[003-AC35] no section says the name of the original (${locale})`, async ({ page }) => {
    await prefer(page.request, { locale });
    await fakeFeed(page, [madeUpPost(1)]);
    await fakeExplore(page, 1);
    await fakeReels(page, [madeUpReel(1)]);

    for (const path of [...sections.map((section) => section.path), '/no-such-page']) {
      await page.goto(path);
      // the section is ready: the opening screen is gone, something is shown and nothing loads
      await expect(page.locator('.splash')).toHaveCount(0);
      await expect(page.getByRole('main').locator('a, button, p').filter({ visible: true }).first()).toBeVisible();
      await expect(page.getByRole('main').getByRole('status', { name: /^(Loading|Загрузка)$/ })).toHaveCount(0);
      await expectNoOriginalName(page);
    }

    await page.goto('/');
    await page.getByRole('button', { name: /^(More|Ещё)$/ }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expectNoOriginalName(page);
  });
}

test.describe('a guest', () => {
  test.use({ guest: true });

  for (const locale of ['en', 'ru']) {
    test(`[003-AC35] login and registration do not say it either (${locale})`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'locale', value: locale, url: baseURL! }]);

      for (const path of ['/login', '/register']) {
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expectNoOriginalName(page);
      }
    });
  }
});
