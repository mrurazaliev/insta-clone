import { expect, prefer, test, type Locator, type Page } from './fixtures';
import { lowContrast } from './contrast';
import { fakeExplore } from './discovery';
import { tourOfPosts } from './post-tour';
import { fakeFeed } from './posts';
import { fakeReels } from './reels';
import { sections } from './sections';
import { tourOfStories } from './story-tour';

const account = '**/api/account';
const answer = { username: 'anna', locale: 'en', theme: 'device' };
const emptyHome = /^(New posts will show up here|Здесь появятся новые публикации)/;
const widths = [360, 414, 767, 768, 1024, 1279, 1280, 1920];

// the numbers of the profile are links too, and its tabs, which have no text, and its close friends
const button = (page: Page) =>
  page.getByRole('main').getByRole('link').filter({ hasText: /./, hasNotText: /\d|^(Close friends|Близкие друзья)$/ }).or(page.getByRole('main').getByRole('button', { name: /^(Create reel|Создать Reels|Send message|Отправить сообщение)$/ })).filter({ visible: true }).first();

async function setCookie(page: Page, name: 'locale' | 'theme', value: string) {
  await prefer(page.request, { [name]: value });
}

async function openSection(page: Page, path: string) {
  await page.goto(path);
  // the empty screen is the one with the most text
  await expect(path === '/' ? page.getByText(emptyHome) : button(page)).toBeVisible();
}

test('[001-AC7] no screen scrolls sideways from 360 to 1920 px', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(account, (route) => route.fulfill({ status: 200, json: answer }));
  await fakeFeed(page, []);
  await fakeExplore(page, 0);
  await fakeReels(page);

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
  await page.route(account, (route) => route.fulfill(up ? { status: 200, json: answer } : { status: 503, json: { code: 'service_unavailable' } }));
  const feed = await fakeFeed(page, []);
  await fakeExplore(page, 0);
  await fakeReels(page);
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
      feed.fails = false;

      for (const section of sections) {
        await openSection(page, section.path);
        await check(`${section.path} ${theme} ${width}`);
        if (section.path !== '/') await checkHovered(button(page), `hovered button of ${section.path} ${theme} ${width}`);
      }

      await page.getByRole('button', { name: 'More', exact: true }).click();
      await expect(page.getByRole('menu')).toBeVisible();
      // wait for the menu to finish appearing
      await page.waitForTimeout(300);
      await check(`menu «More» ${theme} ${width}`);
      await page.keyboard.press('Escape');

      await page.context().setOffline(true);
      await expect(page.getByRole('alert').first()).toBeVisible();
      await check(`offline ${theme} ${width}`);
      await page.context().setOffline(false);

      up = false;
      feed.fails = true;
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

// the login and registration screens with every error shown
async function openWithErrors(page: Page, path: '/login' | '/register') {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  if (path === '/register') {
    await page.locator('input[name="username"]').fill('.bad');
    await page.locator('input[name="email"]').fill('bad');
  }
  await page.locator('button[type="submit"]').click();
  await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
}

test.describe('screens for guests', () => {
  test.use({ guest: true });

  test('[002-AC10] login and registration never scroll sideways from 360 to 1920 px', async ({ page, context }) => {
    for (const language of ['en', 'ru']) {
      await context.addCookies([{ name: 'locale', value: language, url: 'http://localhost:3100' }]);

      for (const path of ['/login', '/register'] as const) {
        await openWithErrors(page, path);

        for (const width of widths) {
          await page.setViewportSize({ width, height: 800 });
          const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(extra, `${path} ${language} ${width}px`).toBeLessThanOrEqual(0);
        }
      }
    }
  });

  test('[001-AC16] the login and registration screens are readable in both themes', async ({ page, context }) => {
    for (const theme of ['light', 'dark']) {
      await context.addCookies([{ name: 'theme', value: theme, url: 'http://localhost:3100' }]);

      for (const path of ['/login', '/register'] as const) {
        await openWithErrors(page, path);
        expect(await lowContrast(page), `${path} ${theme}`).toEqual([]);
      }
    }
  });
});

test('[001-AC16] the menu «More» with its error is readable in both themes', async ({ page }) => {
  await page.route('**/api/auth/logout', (route) => route.fulfill({ status: 500 }));

  for (const theme of ['light', 'dark']) {
    await setCookie(page, 'theme', theme);
    await openSection(page, '/notifications');
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    await expect(page.getByRole('alert').filter({ hasText: "Couldn't log out" })).toBeVisible();
    // wait for the menu to finish appearing
    await page.waitForTimeout(300);

    expect(await lowContrast(page), theme).toEqual([]);
  }
});

// what does not fit on the page: how much it scrolls sideways, and the parts of the upper window that stick out
const problemsOf = (page: Page) =>
  page.evaluate(() => {
    const page = document.documentElement;
    const window = [...document.querySelectorAll('[role=dialog], [role=alertdialog], [role=menu]')].at(-1);
    const wide = [...(window ?? document.querySelector('main')!).querySelectorAll('*')].filter((element) => {
      const { left, right, width } = element.getBoundingClientRect();
      // a photo is wider than its frame on purpose, a list of photos can be scrolled, and the other slides stand beside the frame unseen
      return width > 1 && element.tagName !== 'IMG' && !element.closest('ul, ol, [data-slide][inert]') && (left < -1 || right > page.clientWidth + 1);
    });
    return [page.scrollWidth - page.clientWidth, ...wide.map((element) => element.outerHTML.slice(0, 120))];
  });

async function expectToFit(page: Page, screen: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    // a menu moves to its place a moment after the width changes
    await expect.poll(() => problemsOf(page), `${screen} ${width}px`).toEqual([0]);
  }
}

for (const language of ['en', 'ru'] as const) {
  test(`[005-AC69] posts and their windows fit into 360 to 1920 px (${language})`, async ({ page }) => {
    test.setTimeout(90_000);
    await tourOfPosts(page, language, (screen) => expectToFit(page, screen));
  });

  test(`[010-AC103] [010-AC104] Stories, their window and the viewer fit into 360 to 1920 px (${language})`, async ({ page, account }) => {
    test.setTimeout(120_000);
    await tourOfStories(page, account!.username, language, async (screen) => {
      await expectToFit(page, screen);
      if (screen === 'window' || screen === 'viewer') {
        for (const width of [360, 767]) {
          await page.setViewportSize({ width, height: 800 });
          await expect.poll(() => page.getByRole('dialog').boundingBox(), `${screen} ${width}px`).toEqual({ x: 0, y: 0, width, height: 800 });
        }
      }
      if (!screen.startsWith('viewer')) return;
      for (const [width, height] of [[360, 640], [768, 1024], [1280, 720], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        // the picture takes the whole frame
        const frame = await page.locator('[data-state="ready"] img').first().evaluate((picture) => picture.getBoundingClientRect().toJSON());
        expect(frame.width / frame.height, `${screen} ${width}px`).toBeCloseTo(9 / 16, 2);
        expect(Math.min(frame.left, frame.top), `${screen} ${width}px`).toBeGreaterThanOrEqual(0);
        expect(frame.right, `${screen} ${width}px`).toBeLessThanOrEqual(width);
        expect(frame.bottom, `${screen} ${width}px`).toBeLessThanOrEqual(height);
      }
    });
  });
}

for (const theme of ['light', 'dark'] as const) {
  const readable = async (page: Page, screen: string) => {
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await lowContrast(page), `${screen} ${width}px`).toEqual([]);
    }
  };

  test(`[001-AC16] posts and their windows are readable (${theme})`, async ({ page }) => {
    test.setTimeout(90_000);
    await setCookie(page, 'theme', theme);
    await tourOfPosts(page, 'en', (screen) => readable(page, screen));
  });

  test(`[001-AC16] Stories, their window and the viewer are readable (${theme})`, async ({ page, account }) => {
    test.setTimeout(90_000);
    await setCookie(page, 'theme', theme);
    await tourOfStories(page, account!.username, 'en', (screen) => readable(page, screen));
  });
}
