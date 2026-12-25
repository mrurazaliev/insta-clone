import { readFileSync } from 'node:fs';
import { choose, createWindow, names, openWindow, picture, strip } from './create-window';
import { expect, prefer, test, type Locator, type Page } from './fixtures';
import { blue, green, png, red, yellow } from './pictures';

const file = (name: string, mimeType: string) => ({ name, mimeType, buffer: readFileSync(new URL(`./photos/${name}`, import.meta.url)) });
// four colours from left to right; a square frame shows the middle: half of it green, half blue
const striped = (name: string) => picture(name, png(600, 300, [[red, green, blue, yellow]]));

const frame = (page: Page) => createWindow(page).getByRole('group', { name: /\.(png|jpg|webp)$/ });
const zoom = (page: Page) => createWindow(page).getByRole('slider', { name: 'Zoom' });
const shape = (page: Page, name: string) => createWindow(page).getByRole('radio', { name, exact: true });
const chooseShape = (page: Page, name: string) => createWindow(page).getByText(name, { exact: true }).click();
const button = (page: Page, name: string) => createWindow(page).getByRole('button', { name });

// the colour that is really seen at this place, shares of the width and the height
async function colourAt(place: Locator, x: number, y: number) {
  const shot = (await place.screenshot()).toString('base64');
  const [r, g, b] = await place.page().evaluate(
    async ([data, left, top]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(Math.floor(image.width * left), Math.floor(image.height * top), 1, 1).data;
    },
    [shot, x, y] as const,
  );
  const near = (colour: readonly number[]) => Math.abs(colour[0]! - r!) + Math.abs(colour[1]! - g!) + Math.abs(colour[2]! - b!) < 60;
  const known = { red, green, blue, yellow, 'pure red': [255, 0, 0], 'pure blue': [0, 0, 255] };
  return Object.entries(known).find(([, colour]) => near(colour))?.[0] ?? `${r},${g},${b}`;
}

const edges = async (place: Locator) => [await colourAt(place, 0.05, 0.5), await colourAt(place, 0.95, 0.5)];

// moves the photo in the frame by shares of the frame
async function drag(page: Page, right: number, down = 0) {
  const { x, y, width, height } = (await frame(page).boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * (0.5 + right / 2), y + height * (0.5 + down / 2));
  await page.mouse.move(x + width * (0.5 + right), y + height * (0.5 + down));
  await page.mouse.up();
}

async function openWith(page: Page, ...photos: string[]) {
  await openWindow(page);
  await choose(page, photos.map(striped));
  await expect(strip(page)).toHaveCount(photos.length);
}

test('[005-AC88] the first photos stand in 1:1, each in the centre', async ({ page }) => {
  await openWith(page, 'a.png', 'b.png');

  await expect(shape(page, '1:1')).toBeChecked();
  const { width, height } = (await frame(page).boundingBox())!;
  expect(width / height).toBeCloseTo(1, 1);
  await expect(zoom(page)).toHaveValue('1');
  expect(await edges(frame(page))).toEqual(['green', 'blue']);
});

test('[005-AC9] a shape is for all photos, and each one is in the centre again', async ({ page }) => {
  await openWith(page, 'a.png', 'b.png');
  await zoom(page).fill('2');
  await drag(page, 0.4);

  for (const [name, ratio] of [['4:5', 0.8], ['1.91:1', 1.91]] as const) {
    await chooseShape(page, name);

    for (const n of [0, 1]) {
      await strip(page).nth(n).click();
      const { width, height } = (await frame(page).boundingBox())!;
      expect(width / height).toBeCloseTo(ratio, 1);
      await expect(zoom(page)).toHaveValue('1');
      expect(await colourAt(frame(page), 0.45, 0.5)).toBe('green');
      expect(await colourAt(frame(page), 0.55, 0.5)).toBe('blue');
    }
  }
});

test('[005-AC10] only this photo moves and grows, and the frame is never empty', async ({ page }) => {
  await openWith(page, 'a.png', 'b.png');

  // to the left edge of the photo and not further
  await drag(page, 0.9, 0.9);
  expect(await edges(frame(page))).toEqual(['red', 'green']);

  await zoom(page).focus();
  await page.keyboard.press('End');
  await expect(zoom(page)).toHaveValue('3');
  await drag(page, -0.9);
  await drag(page, -0.9);
  await drag(page, -0.9);
  await drag(page, -0.9);
  await drag(page, -0.9);
  await drag(page, -0.9);
  expect(await edges(frame(page))).toEqual(['yellow', 'yellow']);
  for (const [x, y] of [[0.02, 0.02], [0.98, 0.98]] as const) expect(await colourAt(frame(page), x, y)).toBe('yellow');
  // the small picture shows the same part
  expect(await colourAt(strip(page).first(), 0.5, 0.5)).toBe('yellow');

  // back without zoom: still no empty place
  await zoom(page).focus();
  await page.keyboard.press('Home');
  expect(await edges(frame(page))).toEqual(['blue', 'yellow']);

  await strip(page).nth(1).click();
  await expect(zoom(page)).toHaveValue('1');
  expect(await edges(frame(page))).toEqual(['green', 'blue']);
});

test('[005-AC10] [005-AC70] the photo in the frame moves with the arrow keys', async ({ page }) => {
  await openWith(page, 'a.png');

  await frame(page).focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');

  expect(await edges(frame(page))).toEqual(['red', 'green']);
});

test('[005-AC12] the buttons change the order, the crop stays with its photo', async ({ page }) => {
  await openWith(page, 'a.png', 'b.png', 'c.png');
  await drag(page, 0.9);

  await expect(button(page, 'Move earlier')).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Move later').click();
  expect(await names(page)).toEqual(['b.png', 'a.png', 'c.png']);
  await button(page, 'Move later').click();
  expect(await names(page)).toEqual(['b.png', 'c.png', 'a.png']);
  await expect(button(page, 'Move later')).toHaveAttribute('aria-disabled', 'true');
  expect(await edges(frame(page))).toEqual(['red', 'green']);

  await button(page, 'Move earlier').click();
  expect(await names(page)).toEqual(['b.png', 'a.png', 'c.png']);
  await strip(page).first().click();
  expect(await edges(frame(page))).toEqual(['green', 'blue']);
});

const middle = async (place: Locator) => {
  const { x, y, width, height } = (await place.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
};

test('[005-AC12] a photo is dragged to another place with the mouse', async ({ page }) => {
  await openWith(page, 'a.png', 'b.png', 'c.png', 'd.png');
  await drag(page, 0.9);
  const [from, to] = [await middle(strip(page).nth(0)), await middle(strip(page).nth(2))];

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();

  expect(await names(page)).toEqual(['b.png', 'c.png', 'a.png', 'd.png']);
  await strip(page).nth(2).click();
  expect(await edges(frame(page))).toEqual(['red', 'green']);

  // and back
  await page.mouse.move(to.x, to.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y, { steps: 10 });
  await page.mouse.up();
  expect(await names(page)).toEqual(['a.png', 'b.png', 'c.png', 'd.png']);
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } });

  async function touch(page: Page, points: { x: number; y: number }[], holdFor: number) {
    const session = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [points[0]!]);
    await page.waitForTimeout(holdFor);
    for (const [i, point] of points.entries()) {
      const last = points[i - 1] ?? point;
      for (let step = 1; step <= 5; step++) await send('touchMove', [{ x: last.x + ((point.x - last.x) * step) / 5, y: last.y + ((point.y - last.y) * step) / 5 }]);
    }
    await send('touchEnd', []);
  }

  test('[005-AC12] a photo that is held is dragged with a finger', async ({ page }) => {
    await openWith(page, 'a.png', 'b.png', 'c.png', 'd.png');
    await strip(page).last().scrollIntoViewIfNeeded();
    const places = [await middle(strip(page).nth(3)), await middle(strip(page).nth(1))];

    await touch(page, places, 500);

    expect(await names(page)).toEqual(['a.png', 'd.png', 'b.png', 'c.png']);
  });

  test('[005-AC12] a quick move of a finger over the photos scrolls the window', async ({ page }) => {
    await openWith(page, ...Array.from({ length: 24 }, (_, i) => `${i + 1}.png`));
    const before = await names(page);
    await strip(page).nth(5).scrollIntoViewIfNeeded();
    const start = await middle(strip(page).nth(5));
    await expect(strip(page).last()).not.toBeInViewport();

    await touch(page, [start, { x: start.x, y: start.y - 400 }], 0);

    await expect.poll(async () => (await middle(strip(page).nth(5))).y).toBeLessThan(start.y - 100);
    expect(await names(page)).toEqual(before);
  });

  test('[005-AC10] the photo in the frame follows a finger', async ({ page }) => {
    await openWith(page, 'a.png');
    const { x, y } = await middle(frame(page));

    await touch(page, [{ x, y }, { x: x + 170, y }], 0);

    expect(await edges(frame(page))).toEqual(['red', 'green']);
  });
});

test('[005-AC14] a step back and forward keeps the photos, the shape, the crop and the order', async ({ page }) => {
  await openWith(page, 'a.png', 'b.png', 'c.png');
  await chooseShape(page, '4:5');
  await zoom(page).fill('2');
  await drag(page, 0.9);
  await drag(page, 0.9);
  await button(page, 'Move later').click();

  await button(page, 'Back').click();
  await expect(createWindow(page).getByText('Drag photos here')).toBeVisible();
  await button(page, 'Next').click();

  expect(await names(page)).toEqual(['b.png', 'a.png', 'c.png']);
  await expect(shape(page, '4:5')).toBeChecked();
  await expect(zoom(page)).toHaveValue('2');
  expect(await edges(frame(page))).toEqual(['red', 'red']);
});

test('[005-AC79] a photo of a turned phone stands upright', async ({ page }) => {
  await openWindow(page);
  await choose(page, [file('turned.jpg', 'image/jpeg')]);
  await chooseShape(page, '1.91:1');

  // it is wide: red on the left, blue on the right
  await expect.poll(() => edges(frame(page))).toEqual(['pure red', 'pure blue']);
  expect(await colourAt(frame(page), 0.05, 0.05)).toBe('pure red');
  expect(await colourAt(frame(page), 0.95, 0.95)).toBe('pure blue');
});

test('[005-AC89] of an animated photo the first frame is taken', async ({ page }) => {
  await openWindow(page);
  await choose(page, [file('animated.png', 'image/png'), file('animated.webp', 'image/webp')]);
  await expect(strip(page)).toHaveCount(2);

  for (const n of [0, 1]) {
    await strip(page).nth(n).click();
    // the second frame is blue and comes in 0.1 seconds
    for (let i = 0; i < 4; i++) {
      expect(await colourAt(frame(page), 0.5, 0.5)).toBe('pure red');
      await page.waitForTimeout(70);
    }
  }
});

test('[005-AC9] the shapes are named in Russian', async ({ page }) => {
  await prefer(page.request, { locale: 'ru' });
  await page.goto('/reels');
  await page.getByRole('button', { name: 'Публикация', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Выбрать на устройстве' }).click();
  await (await chooser).setFiles([striped('a.png')]);

  const shapes = page.getByRole('group', { name: 'Форма' }).getByRole('radio');
  await expect(shapes).toHaveCount(3);
  for (const [i, name] of ['1:1', '4:5', '1,91:1'].entries()) await expect(shapes.nth(i)).toHaveAccessibleName(name);
  await expect(page.getByRole('slider', { name: 'Приближение' })).toBeVisible();
});
