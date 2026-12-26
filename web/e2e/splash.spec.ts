import { expect, prefer, test, type Page, type Route } from './fixtures';
import { serverError } from './panels';
import { openAsking, sleepingServer, wakingText } from './sleeping-server';
import { fakeReels } from './reels';

const white = 'rgb(255, 255, 255)';
const black = 'rgb(0, 0, 0)';

// the opening screen over the whole page
const splash = (page: Page) => page.getByRole('status', { name: 'Loading' }).filter({ hasText: 'Insta Clone' });

// The scripts of the site stay on their way until release() is called.
async function holdScripts(page: Page) {
  const held: Route[] = [];
  let isHeld = true;
  await page.route('**/_next/static/**/*.js*', (route) => (isHeld ? void held.push(route) : route.continue()));
  return async () => {
    isHeld = false;
    for (const route of held) await route.continue();
  };
}

// A page whose scripts are held never says that it has loaded. Until its styles have come nobody sees it,
// but the test could already measure it.
async function open(page: Page, address: string) {
  await page.goto(address, { waitUntil: 'commit' });
  await waitForStyles(page);
}

const waitForStyles = (page: Page) =>
  page.waitForFunction(() => {
    const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')];
    return links.length > 0 && links.every((link) => link.sheet);
  });

async function expectCovered(page: Page) {
  await expect(splash(page)).toBeVisible();
  const { width, height } = page.viewportSize()!;
  expect(await splash(page).boundingBox()).toEqual({ x: 0, y: 0, width, height });
  // whatever is under the point, the opening screen is above it
  const onTop = await splash(page).evaluate((screen) => screen.contains(document.elementFromPoint(20, 20)));
  expect(onTop).toBe(true);
}

test('[021-AC1] [021-AC2] it covers a section until the site has started, after a reload too', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));

  // Reels of other tests may have no files
  await fakeReels(page);
  let release = await holdScripts(page);
  await open(page, '/reels');
  await expectCovered(page);
  await release();
  await expect(splash(page)).toHaveCount(0, { timeout: 3_000 });

  release = await holdScripts(page);
  await page.reload({ waitUntil: 'commit' });
  await waitForStyles(page);
  await expectCovered(page);
  await release();
  await expect(splash(page)).toHaveCount(0, { timeout: 3_000 });
  // neither the content policy nor React has anything to say
  expect(errors).toEqual([]);
});

test('[021-AC1] nobody sees it before its styles have come', async ({ page }) => {
  const painted = () => page.evaluate(() => performance.getEntriesByType('paint').length);
  const held: Route[] = [];
  await page.route('**/_next/static/**/*.css*', (route) => void held.push(route));
  await holdScripts(page);
  await page.goto('/reels', { waitUntil: 'commit' });
  await expect(splash(page)).toBeAttached();
  await expect.poll(() => held.length).toBeGreaterThan(0);

  await page.waitForTimeout(1_000);
  expect(await painted()).toBe(0);

  for (const route of held) await route.continue();
  await expect.poll(painted).toBeGreaterThan(0);
  await expectCovered(page);
});

test.describe('for a guest', () => {
  test.use({ guest: true });

  test('[021-AC1] it covers the login page', async ({ page }) => {
    const release = await holdScripts(page);
    await open(page, '/login');
    await expectCovered(page);
    await release();
    await expect(splash(page)).toHaveCount(0, { timeout: 3_000 });
  });

  test('[021-AC2] the login page waits for no data', async ({ page }) => {
    await sleepingServer(page);
    await page.goto('/login');
    await expect(splash(page)).toHaveCount(0, { timeout: 3_000 });
  });
});

test('[021-AC2] it stays until every part of Home has its answer, then the page is ready', async ({ page }) => {
  const held: Route[] = [];
  for (const part of ['tray', 'feed', 'recommendations']) await page.route(`**/api/${part}*`, (route) => void held.push(route));
  await page.goto('/');
  await expect.poll(() => held.length).toBe(3);

  for (const route of held) {
    await page.waitForTimeout(300);
    await expectCovered(page);
    await route.continue();
  }
  await expect(splash(page)).toHaveCount(0);
  expect(await page.getByRole('main').getByRole('status', { name: 'Loading' }).count()).toBe(0);
});

test('[021-AC3] [021-AC5] [021-AC8] it waits for a sleeping server and says so once', async ({ page }, info) => {
  const server = await sleepingServer(page);
  await page.goto('/');
  await expect(splash(page)).toBeVisible();
  await expect(page.getByText(wakingText)).toHaveCount(0);

  // the 5 seconds of a page without scripts do not count here
  await expect(page.getByRole('status').filter({ hasText: wakingText })).toHaveCount(1, { timeout: 8_000 });
  await page.waitForTimeout(1_000);
  await expectCovered(page);
  await expect(page.getByRole('status')).toHaveCount(2);
  const icon = (await splash(page).locator('svg').boundingBox())!;
  const text = (await page.getByText(wakingText).filter({ visible: true }).boundingBox())!;
  expect(text.y).toBeGreaterThan(icon.y + icon.height);
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 700 });
    await page.screenshot({ path: info.outputPath(`waking-${width}.png`) });
  }

  await server.wake();
  await expect(splash(page)).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText(wakingText)).toHaveCount(0);
});

test('[021-AC10] after an error the page opens and the section says it', async ({ page }) => {
  await page.route('**/api/**', serverError);
  await page.goto('/search');
  await expect(splash(page)).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('[021-AC10] without internet the page opens too', async ({ page, context }) => {
  await sleepingServer(page);
  await openAsking(page, '/search');
  await expect(splash(page)).toBeVisible();
  await context.setOffline(true);
  await expect(splash(page)).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('[021-AC1] [021-AC4] it does not come back while sections change', async ({ page }) => {
  const release = await holdScripts(page);
  await open(page, '/');
  await expect(splash(page)).toBeVisible();
  await release();
  await expect(splash(page)).toHaveCount(0);
  await page.evaluate(() => {
    const seen = { splash: 0 };
    const look = () => document.querySelectorAll('[role="status"]').forEach((status) => status.textContent?.includes('Insta Clone') && seen.splash++);
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true });
    Object.assign(window, { seen });
  });

  for (const [name, address] of [['Search', '/search'], ['Reels', '/reels'], ['Home', '/']] as const) {
    await page.getByRole('navigation').getByRole('link', { name }).click();
    await expect(page).toHaveURL(address);
  }

  expect(await page.evaluate(() => (window as unknown as { seen: object }).seen)).toEqual({ splash: 0 });
});

test('[021-AC5] when the scripts do not load, it goes after 5 seconds', async ({ page }) => {
  await page.route('**/_next/static/**/*.js*', (route) => route.abort());
  await open(page, '/reels');
  await expect(splash(page)).toBeVisible();
  await page.waitForTimeout(3_000);
  await expect(splash(page)).toBeVisible();
  await expect(splash(page)).toBeHidden({ timeout: 4_000 });
  // what the server sent can be seen and pressed
  await expect(page.getByRole('main').getByRole('status', { name: 'Loading' })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Search' }).click({ trial: true });
});

test.describe('without JavaScript', () => {
  test.use({ guest: true, javaScriptEnabled: false });

  test('[021-AC5] it goes after 5 seconds', async ({ page }) => {
    await page.goto('/login');
    await expect(splash(page)).toBeVisible();
    await expect(splash(page)).toBeHidden({ timeout: 7_000 });
    await page.getByRole('button', { name: 'Log in' }).click({ trial: true });
  });
});

test('[021-AC6] it has the chosen theme from the first paint', async ({ page }) => {
  await holdScripts(page);
  for (const [theme, device, colour] of [
    ['light', 'dark', white],
    ['dark', 'light', black],
    ['device', 'light', white],
    ['device', 'dark', black],
  ] as const) {
    await prefer(page.request, { theme });
    await page.emulateMedia({ colorScheme: device });
    await open(page, '/');
    await expect(splash(page)).toHaveCSS('background-color', colour);
  }
});

test('[021-AC7] from 360 to 1920 px the icon is in the middle and the name below', async ({ page }) => {
  await holdScripts(page);
  for (const [width, height] of [[360, 640], [768, 1024], [1280, 720], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    await open(page, '/');
    await expect(splash(page)).toBeVisible();

    const icon = (await splash(page).locator('svg').boundingBox())!;
    expect(icon.width).toBe(80);
    expect(Math.abs(icon.x + icon.width / 2 - width / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(icon.y + icon.height / 2 - height / 2)).toBeLessThanOrEqual(1);
    const name = (await splash(page).getByText('Insta Clone', { exact: true }).boundingBox())!;
    expect(Math.abs(name.x + name.width / 2 - width / 2)).toBeLessThanOrEqual(1);
    expect(name.y).toBeGreaterThan(height * 0.8);
    expect(name.y + name.height).toBeLessThanOrEqual(height);
    expect(await splash(page).evaluate((screen) => screen.scrollHeight <= screen.clientHeight && screen.scrollWidth <= screen.clientWidth)).toBe(true);
  }
});

test('[021-AC8] a screen reader hears one «Loading», and the focus is free', async ({ page }) => {
  await holdScripts(page);
  await open(page, '/reels');
  await expect(splash(page)).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(1);

  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.closest('nav, header, main') !== null);
  expect(focused).toBe(true);
});

test('[021-AC9] for those who asked for less motion nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await holdScripts(page);
  await open(page, '/reels');
  await expect(splash(page)).toBeVisible();
  const moving = await splash(page).evaluate((screen) =>
    [screen, ...screen.querySelectorAll('*')].flatMap((part) => part.getAnimations()).map((animation) => (animation.effect as KeyframeEffect).getKeyframes().flatMap(Object.keys)),
  );
  // the screen may only stop being visible, in one step
  for (const keys of moving) expect(keys.filter((key) => !['offset', 'computedOffset', 'easing', 'composite'].includes(key))).toEqual(['visibility', 'visibility']);
  await expect(splash(page)).toHaveCSS('transition-duration', '0s');
});
