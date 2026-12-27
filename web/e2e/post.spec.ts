import { createAccount, expect, prefer, test, webUrl, type Page } from './fixtures';
import { blue, green, png, red } from './pictures';
import { captionOf, publish } from './posts';
import { openAsking, sleepingServer, wakingText } from './sleeping-server';

const three = [png(300, 300, [[red]]), png(300, 300, [[green]]), png(300, 300, [[blue]])];
const loadError = "Couldn't load. Check your connection and try again.";

const content = (page: Page) => page.getByRole('main');
const photo = (page: Page, n: number, total: number) => content(page).getByRole('img', { name: `Photo ${n} of ${total} by` });
const previous = (page: Page) => page.getByRole('button', { name: 'Previous photo' });
const next = (page: Page) => page.getByRole('button', { name: 'Next photo' });

// only one photo is on the screen, and its dot is marked
async function expectOpen(page: Page, n: number, total: number) {
  for (let i = 1; i <= total; i++) {
    if (i === n) await expect(photo(page, i, total)).toBeInViewport({ ratio: 0.9 });
    else await expect(photo(page, i, total)).not.toBeInViewport();
  }
  const dots = page.locator('[data-open]');
  await expect(dots).toHaveCount(total);
  for (let i = 1; i <= total; i++) await expect(dots.nth(i - 1)).toHaveAttribute('data-open', String(i === n));
}

test('[005-AC37] [005-AC53] another person opens a post by its link: author, photo, caption and time', async ({ page, request }) => {
  const author = await createAccount(request);
  const post = await publish(request, { caption: 'first line\n\n  second line' });

  await page.goto(`/p/${post.id}`);

  await expect(content(page).getByText(author.username, { exact: true })).toBeVisible();
  await expect(photo(page, 1, 1)).toBeVisible();
  await expect(photo(page, 1, 1)).toHaveAccessibleName(`Photo 1 of 1 by ${author.username}`);
  expect(await photo(page, 1, 1).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(300);
  expect(await content(page).getByText('first line').innerText()).toBe('first line\n\n  second line');
  const time = content(page).getByRole('link', { name: 'just now' });
  await expect(time).toHaveAttribute('href', `/p/${post.id}`);
  // one photo needs neither buttons nor dots
  await expect(previous(page)).toHaveCount(0);
  await expect(next(page)).toHaveCount(0);
  await expect(page.locator('[data-open]')).toHaveCount(0);
});

test('[005-AC16] a post without a caption has no empty line', async ({ page }) => {
  const { id } = await publish(page.request, { caption: '  ' });

  await page.goto(`/p/${id}`);

  await expect(photo(page, 1, 1)).toBeVisible();
  await expect(captionOf(content(page).getByRole('article'))).toHaveCount(0);
});

test('[005-AC68] the page is in Russian, the caption is not translated', async ({ page }) => {
  const { id, author } = await publish(page.request, { caption: 'a quiet evening', photos: three });
  await prefer(page.request, { locale: 'ru' });

  await page.goto(`/p/${id}`);

  await expect(content(page).getByText('a quiet evening')).toBeVisible();
  await expect(content(page).getByRole('link', { name: 'только что' })).toBeVisible();
  await expect(content(page).getByRole('img', { name: `Фото 1 из 3, автор ${author}` })).toBeVisible();
  await expect(content(page).getByRole('button', { name: 'Следующее фото' })).toBeVisible();
});

test('[005-AC45] [005-AC46] [005-AC81] the buttons open the next and the previous photo', async ({ page }) => {
  const { id } = await publish(page.request, { photos: three });
  await page.goto(`/p/${id}`);
  await expectOpen(page, 1, 3);
  await expect(previous(page)).toHaveCount(0);

  await next(page).click();
  await expectOpen(page, 2, 3);
  await expect(previous(page)).toBeVisible();

  await next(page).click();
  await expectOpen(page, 3, 3);
  await expect(next(page)).toHaveCount(0);

  await previous(page).click();
  await expectOpen(page, 2, 3);
});

test('[005-AC81] the arrow keys open photos while the focus is in the carousel', async ({ page }) => {
  const { id } = await publish(page.request, { photos: three });
  await page.goto(`/p/${id}`);
  await expect(photo(page, 1, 3)).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await expectOpen(page, 1, 3);

  await next(page).focus();
  await page.keyboard.press('ArrowRight');
  await expectOpen(page, 2, 3);
  await page.keyboard.press('ArrowRight');
  // the button is gone, but the focus is still in the carousel
  await expectOpen(page, 3, 3);
  await page.keyboard.press('ArrowRight');
  await expectOpen(page, 3, 3);
  await page.keyboard.press('ArrowLeft');
  await expectOpen(page, 2, 3);
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 800 } });

  // moves a finger over the photo: a real touch, so the browser can also take it for scrolling
  async function swipe(page: Page, x: number, y = 0) {
    const session = await page.context().newCDPSession(page);
    const from = { x: 200, y: 300 };
    const touch = (type: string, points: { x: number; y: number }[]) => session.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: points });
    await touch('touchStart', [from]);
    for (let step = 1; step <= 5; step++) await touch('touchMove', [{ x: from.x + (x * step) / 5, y: from.y + (y * step) / 5 }]);
    await touch('touchEnd', []);
  }

  test('[005-AC81] a swipe opens the photo next to it', async ({ page }) => {
    const { id } = await publish(page.request, { photos: three });
    await page.goto(`/p/${id}`);
    await expectOpen(page, 1, 3);
    // a finger that comes earlier touches the splash and not the photo
    await expect(page.locator('.splash')).toHaveCount(0);

    await swipe(page, -150);
    await expectOpen(page, 2, 3);
    await swipe(page, 150);
    await expectOpen(page, 1, 3);
    // there is nothing before the first one, a short move and a move down change nothing
    await swipe(page, 150);
    await swipe(page, -10);
    await swipe(page, -20, -150);
    await expectOpen(page, 1, 3);
  });
});

for (const [shape, ratio] of [['square', 1], ['portrait', 4 / 5], ['landscape', 1.91]] as const) {
  test(`[005-AC47] the place for a ${shape} photo is kept while it loads`, async ({ page }) => {
    const { id } = await publish(page.request, { shape });
    let send = () => {};
    const held = new Promise<void>((resolve) => (send = resolve));
    await page.route('http://127.0.0.1:4102/**', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(`/p/${id}`);
    const article = content(page).getByRole('article');
    await expect(article).toBeVisible();
    const before = (await article.boundingBox())!;

    send();

    await expect.poll(() => photo(page, 1, 1).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(await article.boundingBox()).toEqual(before);
    const { width, height } = (await photo(page, 1, 1).boundingBox())!;
    expect(width / height).toBeCloseTo(ratio, 1);
  });
}

test('[005-AC52] HTML, a script and a javascript: link in a caption are only text', async ({ page }) => {
  const caption = '<script>window.hacked = 1</script><img src="/x" onerror="window.hacked = 1"> javascript:window.hacked=1 <a href="javascript:window.hacked=1">link</a>';
  const { id } = await publish(page.request, { caption });

  await page.goto(`/p/${id}`);

  await expect(content(page).getByText(caption, { exact: true })).toBeVisible();
  await expect(content(page).getByRole('link', { name: 'link' })).toHaveCount(0);
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
});

test('[005-AC54] no post, a deleted one and a wrong address look the same', async ({ page }) => {
  const { id } = await publish(page.request);
  expect((await page.request.delete(`${webUrl}/api/posts/${id}`)).status()).toBe(204);

  for (const address of ['01a2a98e-2c9d-7562-b2d7-cd435acf9afc', id, 'anything', 'a%2Fb', '%25']) {
    await page.goto(`/p/${address}`);

    await expect(content(page).getByText('Post unavailable', { exact: true })).toBeVisible();
    expect((await content(page).innerText()).split(/\n+/)).toEqual(['Post unavailable', 'Go to Home']);
  }

  await content(page).getByRole('link', { name: 'Go to Home' }).click();
  await expect(page).toHaveURL('/');
});

test('[005-AC43] the page of a post loads, fails and is asked for again like a section', async ({ page }) => {
  const { id } = await publish(page.request);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  let fails = true;
  await page.route(`**/api/posts/${id}`, async (route) => {
    await held;
    await (fails ? route.fulfill({ status: 500, json: { code: 'server_error' } }) : route.continue());
  });

  await page.goto(`/p/${id}`);
  // the opening screen stands over the first page until the answer comes (CR-023)
  await expect(page.locator('.splash')).toBeVisible();

  answer();
  await expect(content(page).getByText(loadError)).toBeVisible();

  fails = false;
  await content(page).getByRole('button', { name: 'Try again' }).click();
  await expect(photo(page, 1, 1)).toBeVisible();
});

test('[005-AC43] the page of a post waits for a sleeping server', async ({ page }) => {
  const { id } = await publish(page.request);
  await page.clock.install();
  const server = await sleepingServer(page);
  await openAsking(page, `/p/${id}`);
  // the opening screen stands over the first page until the answer comes (CR-023)
  await expect(page.locator('.splash')).toBeVisible();

  await page.clock.fastForward(5_000);
  await expect(page.getByText(wakingText).filter({ visible: true })).toHaveCount(1);

  await server.wake();
  await expect(photo(page, 1, 1)).toBeVisible();
});

test('[005-AC43] without internet the page of a post says so and loads when it returns', async ({ page, context }) => {
  const { id } = await publish(page.request);
  const server = await sleepingServer(page);
  await openAsking(page, `/p/${id}`);
  await context.setOffline(true);
  await expect(page.getByRole('alert').filter({ hasText: 'No internet connection' })).toBeVisible();

  await server.wake();
  await context.setOffline(false);

  await expect(photo(page, 1, 1)).toBeVisible();
});
