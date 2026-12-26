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
      // the menu is icons only: on a medium screen, and beside the chats on a wide one too (025-AC1)
      if (width === 768 || (width === 1280 && path === '/messages')) {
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
      // the numbers, the tabs and the close friends of the profile and the time of a post are links too
      await expect(page.getByRole('main').locator('a:not([aria-current], [href$="/reposts"], [href$="/close-friends"])').filter({ hasNotText: /\d/ })).toBeVisible();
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
