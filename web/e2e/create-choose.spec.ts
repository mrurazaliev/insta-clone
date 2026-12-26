import { choose, createButton, createWindow, drop, names, openWindow, picture, strip } from './create-window';
import { expect, prefer, test, type Page } from './fixtures';
import { blue, green, ofWeight, png, red } from './pictures';
import { fakeFeed, madeUpPosts } from './posts';
import { sections } from './sections';

const megabyte = 1024 * 1024;
const small = (name: string) => picture(name, png(60, 40));
const closeWindow = (page: Page) => createWindow(page).getByRole('button', { name: 'Close' }).click();
const more = (page: Page) => page.getByRole('button', { name: 'More', exact: true });

// since 032 while the mouse is on the menu
test('[005-AC1] in an open menu «Create new» and «Post» stand above «More»', async ({ page }) => {
  for (const [locale, heading, item, name, moreName] of [['en', 'Create new', 'Post', 'Create post', 'More'], ['ru', 'Создать новое', 'Публикация', 'Создать публикацию', 'Ещё']] as const) {
    await prefer(page.request, { locale });
    for (const width of [1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/reels');

      const button = page.getByRole('button', { name, exact: true });
      await button.hover();
      const title = (await page.getByText(heading, { exact: true }).filter({ visible: true }).boundingBox())!;
      await expect(button.getByText(item, { exact: true })).toBeVisible();
      await expect(button.locator('svg')).toBeVisible();
      const place = (await button.boundingBox())!;
      const below = (await page.getByRole('button', { name: moreName, exact: true }).boundingBox())!;
      expect(title.x).toBeLessThan(40);
      expect(title.y).toBeLessThan(place.y);
      expect(place.y + place.height).toBeLessThanOrEqual(below.y);
      expect(below.y - place.y).toBeLessThan(120);
    }
  }
});

test('[005-AC2] from 768 px it is an icon with a name and a hint', async ({ page }) => {
  for (const width of [768, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/reels');

    const button = page.getByRole('button', { name: 'Create post', exact: true });
    await expect(button).toHaveAttribute('title', 'Create post');
    const place = (await button.boundingBox())!;
    expect(place.x).toBeLessThan(30);
    expect(place.width).toBeLessThan(60);
    expect(place.y + place.height).toBeLessThanOrEqual((await more(page).boundingBox())!.y);
    await expect(page.getByText('Create new', { exact: true }).filter({ visible: true })).toHaveCount(0);
    await expect(button.getByText('Post', { exact: true })).toBeHidden();
  }
});

test('[005-AC3] under 768 px the icon is in the top bar', async ({ page }) => {
  for (const width of [360, 767]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/reels');

    const top = page.getByRole('banner');
    const button = top.getByRole('button', { name: 'Create post', exact: true });
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('title', 'Create post');
    await expect(top.getByRole('link', { name: 'Notifications' })).toBeVisible();
    await expect(top.getByRole('button', { name: 'More', exact: true })).toBeVisible();
    // the hidden column has the same button
    await expect(page.getByRole('button', { name: 'Create post', exact: true })).toHaveCount(1);
  }
});

test('[005-AC4] the window opens above every section', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const { path } of sections) {
    await openWindow(page, path);

    await expect(createWindow(page)).toBeVisible();
    await expect(createWindow(page).getByText('Drag photos and videos here')).toBeVisible();
    await expect(page).toHaveURL(path);
    const { width } = (await createWindow(page).boundingBox())!;
    expect(width).toBeLessThan(900);
    await closeWindow(page);
    await expect(createWindow(page)).toHaveCount(0);
  }
});

test('[005-AC4] on a phone the window takes the whole screen', async ({ page }) => {
  for (const width of [360, 767]) {
    await page.setViewportSize({ width, height: 700 });
    await openWindow(page);

    await expect.poll(() => createWindow(page).boundingBox()).toEqual({ x: 0, y: 0, width, height: 700 });
  }
});

test('[005-AC5] chosen and dropped photos are added to the end in their order', async ({ page }) => {
  await openWindow(page);

  // the big one takes longer to read than the small ones after it
  await choose(page, [picture('c.png', png(4000, 3000, [[red]])), picture('a.png', png(60, 40, [[green]])), small('b.png')]);
  await expect(strip(page)).toHaveCount(3);
  expect(await names(page)).toEqual(['c.png', 'a.png', 'b.png']);

  await drop(page, [picture('e.png', png(60, 40, [[blue]])), small('d.png')]);
  await expect(strip(page)).toHaveCount(5);
  await choose(page, [small('a.png')]);
  await expect(strip(page)).toHaveCount(6);
  expect(await names(page)).toEqual(['c.png', 'a.png', 'b.png', 'e.png', 'd.png', 'a.png']);

  for (const photo of await strip(page).locator('img').all()) {
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
});

test('[005-AC5] a file dropped beside the window does not open instead of the site', async ({ page }) => {
  await openWindow(page);

  const prevented = await page.evaluate(() => {
    const event = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() });
    event.dataTransfer!.items.add(new File([], 'a.png'));
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  });

  expect(prevented).toBe(true);
});

test('[005-AC6] each file that does not suit is named with its reason, the good one is added', async ({ page }) => {
  const files = [
    picture('a gif.jpg', Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'latin1')),
    picture('heavy.png', ofWeight(png(60, 40), 10 * megabyte + 1)),
    small('good.png'),
    picture('large.png', png(10_000, 5_100)),
    picture('broken.png', png(60, 40).subarray(0, 30)),
    picture('10 MB.png', ofWeight(png(60, 40), 10 * megabyte)),
  ];
  await openWindow(page);

  await choose(page, files);

  await expect(strip(page)).toHaveCount(2);
  expect(await names(page)).toEqual(['good.png', '10 MB.png']);
  await expect(createWindow(page).getByRole('alert').getByRole('paragraph')).toHaveText([
    'a gif.jpg: JPEG, PNG, WebP photos and MP4, MOV, WebM videos work',
    'heavy.png: the photo is over 10 MB',
    'large.png: the photo is over 50 megapixels',
    "broken.png: couldn't open the file",
  ]);
  // above the photos: under a long list nobody would see it
  await expect(createWindow(page).getByRole('alert')).toBeInViewport({ ratio: 1 });
  const { y } = (await createWindow(page).getByRole('alert').boundingBox())!;
  expect(y).toBeLessThan((await strip(page).first().boundingBox())!.y);

  // the next choice has its own messages
  await choose(page, [small('one more.png')]);
  await expect(strip(page)).toHaveCount(3);
  await expect(createWindow(page).getByRole('alert')).toHaveCount(0);
});

test('[005-AC6] when nothing suits, the choice of files stays with the reasons', async ({ page }) => {
  await prefer(page.request, { locale: 'ru' });
  await page.goto('/reels');
  await page.getByRole('button', { name: 'Создать публикацию', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Создание публикации' });

  const chooser = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Выбрать на устройстве' }).click();
  await (await chooser).setFiles([picture('текст.png', Buffer.from('just a text'))]);

  await expect(dialog.getByRole('alert')).toHaveText('текст.png: подойдут фото JPEG, PNG, WebP и видео MP4, MOV, WebM');
  await expect(dialog.getByText('Перетащите сюда фото и видео')).toBeVisible();
});

test('[005-AC7] of 33 photos the first 30 are kept, and it is said', async ({ page }) => {
  await openWindow(page);
  await choose(page, Array.from({ length: 28 }, (_, i) => small(`${i + 1}.png`)));
  await expect(strip(page)).toHaveCount(28);

  await choose(page, Array.from({ length: 5 }, (_, i) => small(`${i + 29}.png`)));

  await expect(createWindow(page).getByRole('alert')).toHaveText('A post can have up to 30 photos and videos');
  expect(await names(page)).toEqual(Array.from({ length: 30 }, (_, i) => `${i + 1}.png`));
});

test('[005-AC8] photos are removed one by one, after the last one the choice of files is back', async ({ page }) => {
  await openWindow(page);
  await choose(page, ['a.png', 'b.png', 'c.png'].map(small));
  await expect(strip(page)).toHaveCount(3);
  const remove = createWindow(page).getByRole('button', { name: 'Remove photo' });

  await strip(page).nth(1).click();
  await remove.click();
  expect(await names(page)).toEqual(['a.png', 'c.png']);

  await remove.click();
  await remove.click();
  await expect(createWindow(page).getByText('Drag photos and videos here')).toBeVisible();
  await expect(strip(page)).toHaveCount(0);

  // the same file can be chosen again
  await choose(page, [small('a.png')]);
  await expect(strip(page)).toHaveCount(1);
});

test('[005-AC42] the button of the empty feed opens the window', async ({ page }) => {
  await fakeFeed(page, []);
  await page.goto('/');

  await page.getByRole('main').getByRole('button', { name: 'Create post' }).click();

  await expect(createWindow(page)).toBeVisible();
});

test('[005-AC70] the focus stays in the window and returns to the button that opened it', async ({ page }) => {
  await page.goto('/reels');
  await createButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(createWindow(page)).toBeVisible();

  const inside = () => createWindow(page).evaluate((dialog) => dialog.contains(document.activeElement));
  for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    expect(await inside()).toBe(true);
  }

  // also when the button with the focus disappears
  await choose(page, [small('a.png')]);
  await createWindow(page).getByRole('button', { name: 'Remove photo' }).press('Enter');
  await expect(strip(page)).toHaveCount(0);
  await page.keyboard.press('Tab');
  expect(await inside()).toBe(true);

  await page.keyboard.press('Escape');
  await expect(createWindow(page)).toHaveCount(0);
  await expect(createButton(page)).toBeFocused();
});

test('[005-AC70] when that button is gone, the focus goes to the content of the page', async ({ page, context }) => {
  const feed = await fakeFeed(page, []);
  await page.goto('/');
  await page.getByRole('main').getByRole('button', { name: 'Create post' }).click();
  await expect(createWindow(page)).toBeVisible();

  // posts come while the window is open
  feed.posts = madeUpPosts(2);
  await context.setOffline(true);
  await context.setOffline(false);
  await expect(page.getByRole('article', { includeHidden: true })).toHaveCount(2);
  await page.keyboard.press('Escape');

  await expect(createWindow(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
});
