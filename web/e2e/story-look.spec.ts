import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { expect, filesUrl, test, webUrl } from './fixtures';
import { lowContrast } from './contrast';
import { addComment, commentsPanel, openComments, openStill, unavailable, viewersPanel } from './panels';
import { blue, png } from './pictures';
import { fakeFeed, madeUpPosts } from './posts';
import { authors, expectOpen, fakeStories, fakeTray, inViewer, madeUpNames, newAuthor, own, publishStory, tray, viewer } from './stories';

const link = (name: string) => `${filesUrl}/files/avatar-${name}?signature=1`;
const header = (page: Page) => viewer(page).locator('header');

// the photo has come and is on the screen
const expectPhoto = (place: Locator) => expect.poll(() => place.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth).catch(() => 0)).toBeGreaterThan(0);

async function sendAvatar(request: APIRequestContext) {
  const res = await request.put(`${webUrl}/api/avatar`, { data: png(300, 300, [[blue]]), headers: { 'Content-Type': 'image/png' } });
  expect(res.status()).toBe(200);
}

test.describe('[022-AC5] an avatar', () => {
  test('stands in the row, also in «Your story», and in the viewer', async ({ page }) => {
    const server = await fakeStories(page, { boris: 1 });
    server.row.avatars = { boris: link('boris') };
    server.row.ownAvatar = link('own');
    await page.goto('/');

    await expectPhoto(own(page));
    await expect(own(page).locator('img')).toHaveAttribute('src', link('own'));
    await expectPhoto(authors(page).first());

    await authors(page).first().click();
    await expectPhoto(header(page));
    await expect(header(page).locator('img')).toHaveAttribute('src', link('boris'));
  });

  test('of a real person stands at their comment and in the list of viewers', async ({ page, account, playwright }) => {
    const vera = await newAuthor(playwright, []);
    await sendAvatar(vera.request);
    const { id } = await publishStory(page.request);
    await vera.request.put(`${webUrl}/api/stories/${id}/view`);
    await addComment(vera.request, id, 'Hello');

    await openStill(page, account!.username);
    await openComments(page);
    await expectPhoto(commentsPanel(page).getByRole('listitem'));
    await page.keyboard.press('Escape');

    await viewer(page).getByRole('button', { name: 'Seen by 1' }).click();
    await expectPhoto(viewersPanel(page).getByRole('listitem'));
  });
});

test('[022-AC6] without an avatar, or when it does not load, the first letter stands there', async ({ page }) => {
  const server = await fakeStories(page, { boris: 1, vera: 1 });
  server.row.avatars = { boris: link('boris') };
  await page.route('**/files/avatar-*', (route) => route.fulfill({ status: 403 }));
  await page.route('**/api/profiles/boris', (route) => route.fulfill({ json: { avatar: link('boris') } }));
  await page.goto('/');

  for (const [i, letter] of ['B', 'V'].entries()) {
    const circle = authors(page).nth(i);
    await expect(circle.getByText(letter, { exact: true })).toBeVisible();
    await expect(circle.locator('img')).toHaveCount(0);
  }
  await authors(page).nth(1).click();
  await expect(header(page).getByText('V', { exact: true })).toBeVisible();
});

test.describe('[022-AC8] the row stands above the feed, from edge to edge', () => {
  for (const count of [0, 5]) {
    test(count > 0 ? 'with recommendations' : 'without recommendations', async ({ page }) => {
      const people = Array.from({ length: count }, (_, i) => ({ username: `popular.${i}`, name: '', avatar: null }));
      await page.route('**/api/recommendations', (route) => route.fulfill({ json: { people } }));
      await fakeFeed(page, madeUpPosts(1));
      await fakeTray(page, madeUpNames(20));
      await page.goto('/');
      const post = page.getByRole('article').first();
      await expect(post).toBeVisible();
      await expect(authors(page)).toHaveCount(20);

      for (const width of [360, 768, 1279, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const sidesOf = async (place: Locator) => {
          const { left, right } = await boxOf(place);
          return [Math.round(left), Math.round(right)];
        };
        await expect.poll(async () => String(await sidesOf(tray(page))) === String(await sidesOf(post)), `${width}px`).toBe(true);
        if (count > 0 && width >= 1280) await expect(page.getByRole('link', { name: 'popular.0' })).toBeVisible();
      }
    });
  }
});

const frame = (page: Page) => viewer(page).locator('[data-state="ready"]').first();

test('[022-AC1] on a wide screen the frame is as high as the window, the cross and the arrows stand beside it', async ({ page }) => {
  await fakeStories(page, { boris: 2 });
  await openStill(page, 'boris');

  for (const [width, height] of [[768, 1024], [1280, 720], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => Math.round((await boxOf(frame(page))).height), `${width}px`).toBe(height);
    const { left, right } = await boxOf(frame(page));
    expect((await boxOf(inViewer(page, 'Previous'))).right).toBeLessThanOrEqual(left);
    for (const name of ['Next', 'Close']) expect((await boxOf(inViewer(page, name))).left, name).toBeGreaterThanOrEqual(right);
    for (const name of ['Play', 'Like', 'Comments: 0']) {
      const button = await boxOf(inViewer(page, name));
      expect([button.left >= left, button.right <= right], name).toEqual([true, true]);
    }
  }
});

test('[022-AC2] on a phone the picture is whole and the rest of the screen has the colour of the Story', async ({ page }) => {
  const server = await fakeStories(page, { boris: 1 });
  server.stories.boris![0]!.color = '#ffff00';
  await page.setViewportSize({ width: 390, height: 844 });
  await openStill(page, 'boris');

  const { left, top, width, height, bottom } = await boxOf(frame(page));
  expect([left, width, top > 0]).toEqual([0, 390, true]);
  expect(width / height).toBeCloseTo(9 / 16, 2);
  // yellow under the shade of the buttons
  const [[r, g, b]] = (await pixels(page, [[2, bottom + 2]])) as [number[]];
  expect([r! > 60, Math.abs(r! - g!) < 6, b! < r! / 2]).toEqual([true, true, true]);
});

for (const [name, colour, value] of [['white', '#ffffff', 255], ['black', '#000000', 0]] as const) {
  test(`[022-AC3] what lies on a ${name} photo can be read`, async ({ page }) => {
    const server = await fakeStories(page, { boris: 2 });
    for (const story of server.stories.boris!) story.color = colour;
    await page.route('**/files/boris-*', (route) => route.fulfill({ contentType: 'image/png', body: png(90, 160, [[[value, value, value]]]) }));
    await openStill(page, 'boris');

    for (const [width, height] of [[360, 640], [390, 844], [1280, 720]] as const) {
      await page.setViewportSize({ width, height });
      for (const text of [header(page).getByText('boris', { exact: true }), header(page).locator('time'), inViewer(page, 'Comments: 0')]) {
        expect(await text.evaluate((element) => getComputedStyle(element).color)).toBe('rgb(255, 255, 255)');
        // beside the letters, at their height
        const { left, right, top, bottom } = await boxOf(text);
        const middle = (top + bottom) / 2;
        const around = await pixels(page, [left - 1, right + 1].flatMap((x) => [[x, middle - 8], [x, middle + 8]]));
        for (const pixel of around) expect(contrastWithWhite(pixel), `${width}px, ${pixel}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
}

test('[022-AC4] a button on the frame does its work and does not turn over, a press beside it does', async ({ page }) => {
  await fakeStories(page, { boris: 2 });
  await page.route('**/api/stories/*/like', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/stories/*/comments*', (route) => route.fulfill({ json: { count: 0, comments: [], next: null } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await openStill(page, 'boris');

  await inViewer(page, 'Like').click();
  await expect(viewer(page).getByRole('button', { name: /unlike|remove like/i })).toBeVisible();
  await openComments(page);
  await page.keyboard.press('Escape');
  await expect(commentsPanel(page)).toBeHidden();
  await expectOpen(page, 'boris-1');

  // the header itself is no button: the press goes to the frame under it
  const { top, bottom } = await boxOf(header(page).locator('time'));
  await page.mouse.click(230, (top + bottom) / 2);
  await expectOpen(page, 'boris-2');
});

for (const theme of ['light', 'dark'] as const) {
  test(`[022-AC9] an error and «Story unavailable» are readable (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await fakeStories(page, { boris: 1 });
    await page.route(`${filesUrl}/**`, (route) => route.fulfill({ status: 403 }));
    await page.goto('/stories/boris');
    await expect(inViewer(page, 'Try again')).toBeVisible();
    expect(await lowContrast(page)).toEqual([]);

    await page.goto('/stories/nobody');
    await expect(viewer(page).getByText(unavailable, { exact: true })).toBeVisible();
    expect(await lowContrast(page)).toEqual([]);
  });
}

async function boxOf(place: Locator) {
  const { x, y, width, height } = (await place.boundingBox())!;
  return { left: x, top: y, right: x + width, bottom: y + height, width, height };
}

// the colours that are really seen at these places of the window
async function pixels(page: Page, places: number[][]) {
  const shot = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ([data, all]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const scale = image.width / innerWidth;
      return all.map(([x, y]) => [...context.getImageData(Math.floor(x! * scale), Math.floor(y! * scale), 1, 1).data].slice(0, 3));
    },
    [shot, places] as const,
  );
}

function contrastWithWhite(pixel: number[]) {
  const [r, g, b] = pixel.map((part) => (part / 255 <= 0.03928 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05);
}
