import { expect, prefer, test, type Page } from './fixtures';
import { fakeExplore } from './discovery';
import { fakeReels, reelWindow } from './reels';
import { openAsking } from './sleeping-server';

// spec 001, "Sections and texts"; Home shows posts since 005 (feed.spec.ts), and Reels opens a window since 012
const empty = [
  { path: '/search', en: ['People you find will appear here. Meanwhile, take a look at new posts.', 'Open Explore'], ru: ['Здесь появятся люди, которых вы найдёте. Пока посмотрите новые публикации.', 'Открыть Интересное'], to: '/explore' },
  { path: '/explore', en: ['New posts from public accounts will appear here. Meanwhile, watch short videos.', 'Open Reels'], ru: ['Здесь появятся новые посты открытых аккаунтов. Пока посмотрите короткие видео.', 'Открыть Reels'], to: '/reels' },
  { path: '/reels', en: ['Short videos will appear here. Meanwhile, take a look at new posts.', 'Create reel'], ru: ['Здесь появятся короткие видео. Пока посмотрите новые посты.', 'Создать Reels'], to: null },
  { path: '/messages', en: ['Your chats will appear here. Find someone to message.', 'Find people'], ru: ['Здесь появятся ваши переписки. Найдите человека, чтобы написать ему.', 'Найти людей'], to: '/search' },
  { path: '/notifications', en: ['Likes, comments and new followers will appear here. Meanwhile, find people to follow.', 'Find people'], ru: ['Здесь появятся лайки, комментарии и новые подписчики. Пока найдите людей, на которых хотите подписаться.', 'Найти людей'], to: '/search' },
  { path: '/profile', en: ['Your posts will appear here. Meanwhile, find people to follow.', 'Find people'], ru: ['Здесь появятся ваши публикации. Пока найдите людей, на которых хотите подписаться.', 'Найти людей'], to: '/search' },
] as const;

const account = '**/api/account';
const loadError = "Couldn't load. Check your connection and try again.";

const content = (page: Page) => page.getByRole('main');
const spinner = (page: Page) => content(page).getByRole('status', { name: 'Loading' });
const ok = { status: 200, json: { username: 'anna', locale: 'en', theme: 'device' } };
const unavailable = { status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } };

test('[001-AC17] while the answer is awaited, a placeholder is shown, not the empty text', async ({ page }) => {
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route(account, async (route) => {
    await held;
    await route.fulfill(ok);
  });

  await page.goto(empty[0].path);

  await expect(spinner(page)).toBeVisible();
  // a turning circle of short strokes, which stands still for those who asked for less motion
  await expect(spinner(page).locator('line')).toHaveCount(12);
  const motion = () => spinner(page).locator('svg').evaluate((circle) => getComputedStyle(circle).animationName);
  expect(await motion()).toBe('spin');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await motion()).toBe('none');
  await expect(content(page).getByText(empty[0].en[0])).toBeHidden();

  answer();
  await expect(content(page).getByText(empty[0].en[0])).toBeVisible();
  await expect(spinner(page)).toBeHidden();
});

test('[001-AC18] with a real server and no data, each section shows its text and button', async ({ page }) => {
  // other tests publish posts and Reels, and these sections show them since 007 and 012
  await fakeExplore(page, 0);
  await fakeReels(page);
  for (const language of ['en', 'ru'] as const) {
    await prefer(page.request, { locale: language });

    for (const section of empty) {
      await page.goto(section.path);

      const [text, action] = section[language];
      await expect(content(page).getByText(text, { exact: true })).toBeVisible();
      await expect(content(page).getByRole(section.to ? 'link' : 'button', { name: action, exact: true })).toBeVisible();
    }
  }
});

test('[001-AC19] the button of an empty screen opens the section from the table', async ({ page }) => {
  await fakeExplore(page, 0);
  await fakeReels(page);
  await page.route(account, (route) => route.fulfill(ok));

  for (const section of empty) {
    await page.goto(section.path);
    await content(page).getByRole(section.to ? 'link' : 'button', { name: section.en[1] }).click();
    if (section.to) await expect(page).toHaveURL(section.to);
    else await expect(reelWindow(page)).toBeVisible();
  }
});

for (const [name, fail] of [
  ['cannot be reached', 'abort'],
  ['answers with an error', 'error'],
  ['does not answer', 'silence'],
] as const) {
  test(`[001-AC20] when the server ${name}, an error and «Try again» are shown`, async ({ page }) => {
    await page.clock.install();
    await page.route(account, async (route) => {
      if (fail === 'abort') await route.abort();
      if (fail === 'error') await route.fulfill(unavailable);
      // 'silence': the request is left without an answer
    });

    await openAsking(page, '/notifications');
    // the server may be asleep, so the section waits for it (003-AC14)
    if (fail !== 'error') await page.clock.fastForward(90_000);

    await expect(content(page).getByText(loadError)).toBeVisible();
    await expect(content(page).getByRole('button', { name: 'Try again' })).toBeVisible();
    await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click();
    await expect(page).toHaveURL('/explore');
  });
}

test('[001-AC21] «Try again» loads the section without reloading the page', async ({ page }) => {
  let response: typeof ok | typeof unavailable = unavailable;
  await page.route(account, (route) => route.fulfill(response));
  await page.goto(empty[4].path);
  await expect(content(page).getByText(loadError)).toBeVisible();
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  response = ok;
  await content(page).getByRole('button', { name: 'Try again' }).click();

  await expect(content(page).getByText(empty[4].en[0])).toBeVisible();
  expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true);
});
