import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { colourAt } from './colours';
import { lowContrast } from './contrast';
import { caption, choose, chooseShape, createWindow, frame, inWindow, looks, openWindow, picture, strip, toCaption, toOrder } from './create-window';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { choose as chooseItem, editWindow, posts } from './own-post';
import { blue, green, png, red } from './pictures';
import { onlyPostsOf } from './posts';
import { clip } from './videos';

const redOne = picture('red.png', png(400, 400, [[red]]));
const blueOne = picture('blue.png', png(400, 400, [[blue]]));
const four = picture('four.png', png(800, 800, [[red, green], [blue, red]]));

const filter = (page: Page, name: string) => looks(page).getByText(name, { exact: true }).click();
const radio = (page: Page, name: string) => looks(page).getByRole('radio', { name, exact: true });
const slider = (page: Page, name: string) => createWindow(page).getByRole('slider', { name, exact: true });
const photoOf = (page: Page, n: number) => posts(page).first().getByRole('img', { name: `Photo ${n} of` });

// red, green and blue of the middle of a picture
async function middle(place: ReturnType<typeof frame>) {
  const colour = await colourAt(place, 0.4, 0.4);
  return { red: [...red], green: [...green], blue: [...blue] }[colour] ?? colour.split(',').map(Number);
}
const spread = (colour: number[]) => Math.max(...colour) - Math.min(...colour);

async function openLooks(page: Page, files = [redOne, blueOne]) {
  await openWindow(page);
  await choose(page, files);
  await strip(page).nth(files.length - 1).waitFor();
  await inWindow(page, 'Next').click();
  await looks(page).waitFor();
}

test.beforeEach(({ page, account }) => onlyPostsOf(page, account!.username));

test('[018-AC15] a filter and a setting change this photo at once, and the other stays as it was', async ({ page }) => {
  await openLooks(page);
  await expect(looks(page).getByRole('radio')).toHaveCount(9);
  await expect(radio(page, 'No filter')).toBeChecked();

  await filter(page, 'Black and white');
  await expect.poll(async () => spread(await middle(frame(page)))).toBeLessThan(8);
  const [before] = await middle(frame(page));
  await slider(page, 'Brightness').fill('60');
  await expect.poll(async () => (await middle(frame(page)))[0]).toBeGreaterThan(before! + 20);

  await strip(page).nth(1).click();
  await expect(radio(page, 'No filter')).toBeChecked();
  await expect(slider(page, 'Brightness')).toHaveValue('0');
  expect(await colourAt(frame(page), 0.4, 0.4)).toBe('blue');
});

test('[018-AC16] everybody sees the photo as the author saw it in the window', async ({ page }) => {
  await openLooks(page, [four, blueOne]);
  await filter(page, 'Old photo');
  await slider(page, 'Vignette').fill('70');
  await slider(page, 'Contrast').fill('30');
  const places = [[0.25, 0.25], [0.7, 0.25], [0.25, 0.75], [0.05, 0.05]] as const;
  const colours = async (picture: ReturnType<typeof frame>) => {
    const all = [];
    for (const [x, y] of places) all.push(await colourAt(picture, x, y));
    return all;
  };
  const inFrame = await colours(frame(page));
  await toCaptionFromLooks(page);
  await inWindow(page, 'Share').click();
  await expect(createWindow(page)).toHaveCount(0);
  await expect(photoOf(page, 1)).toBeVisible();
  await expect.poll(() => photoOf(page, 1).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);

  const numbers = (colour: string) => ({ red: [...red], green: [...green], blue: [...blue] })[colour] ?? colour.split(',').map(Number);
  for (const [i, colour] of (await colours(photoOf(page, 1))).entries()) {
    const [seen, published] = [numbers(inFrame[i]!), numbers(colour)];
    expect(Math.max(...seen.map((value, n) => Math.abs(value - published[n]!))), `place ${i}: ${inFrame[i]} and ${colour}`).toBeLessThan(25);
  }
});

const toCaptionFromLooks = async (page: Page) => {
  await inWindow(page, 'Next').click();
  await caption(page).waitFor();
};

test('[018-AC17] «Reset» gives the photo back without a filter and settings', async ({ page }) => {
  await openLooks(page);
  await filter(page, 'Black and white');
  await slider(page, 'Fade').fill('80');
  await inWindow(page, 'Reset').click();
  await expect(radio(page, 'No filter')).toBeChecked();
  await expect(slider(page, 'Fade')).toHaveValue('0');
  await expect.poll(() => colourAt(frame(page), 0.4, 0.4)).toBe('red');
  await expect(inWindow(page, 'Reset')).toBeFocused();
});

test('[018-AC18] another shape, another order and the steps back keep the look of each photo', async ({ page }) => {
  await openLooks(page);
  await filter(page, 'Black and white');
  await slider(page, 'Warmth').fill('10');
  await toCaptionFromLooks(page);
  await toOrder(page);
  await chooseShape(page, '4:5');
  await inWindow(page, 'Move later').click();
  await inWindow(page, 'Next').click();
  await expect(radio(page, 'Black and white')).toBeChecked();
  await expect(slider(page, 'Warmth')).toHaveValue('10');
  await strip(page).nth(0).click();
  await expect(radio(page, 'No filter')).toBeChecked();
});

test('[018-AC19] a published post has no filters to change', async ({ page }) => {
  await openLooks(page, [redOne]);
  await toCaptionFromLooks(page);
  await inWindow(page, 'Share').click();
  await expect(createWindow(page)).toHaveCount(0);
  // for a moment the page below is still there, with the menus of its Reels
  await expect(page).toHaveURL('/');
  await chooseItem(page, 'Edit');
  await expect(editWindow(page).getByRole('textbox', { name: 'Caption' })).toBeVisible();
  await expect(editWindow(page).getByRole('slider')).toHaveCount(0);
  await expect(editWindow(page).getByRole('radio')).toHaveCount(0);
});

test('[018-AC20] a failure keeps the look, and the photo that is changed then is sent anew', async ({ page, account }) => {
  let photos = 0;
  page.on('request', (request) => void (request.method() === 'POST' && request.url().includes('/api/photos') && photos++));
  await page.route('**/api/posts', (route) => route.fulfill({ status: 500, json: { code: 'server_error' } }));
  await openLooks(page, [redOne]);
  await filter(page, 'Black and white');
  await toCaptionFromLooks(page);
  await inWindow(page, 'Share').click();
  await expect(createWindow(page).getByRole('alert')).toBeVisible();
  await inWindow(page, 'Back').click();
  await expect(radio(page, 'Black and white')).toBeChecked();
  await filter(page, 'Warm');
  await toCaptionFromLooks(page);
  await page.unroute('**/api/posts');
  await inWindow(page, 'Share').click();
  await expect(createWindow(page)).toHaveCount(0);
  expect(photos).toBe(2);
  const { posts: made } = await (await page.request.get(`${webUrl}/api/profiles/${account!.username}/posts`)).json();
  expect(made).toHaveLength(1);
});

test('[018-AC15] a video has no filters: the step begins with a photo, and a post of videos goes past it', async ({ page }) => {
  await openLooks(page, [clip('wide.mp4'), redOne]);
  await expect(frame(page)).toHaveAccessibleName('red.png');
  await strip(page).nth(0).click();
  await expect(looks(page)).toHaveCount(0);
  await inWindow(page, 'Back').click();
  await strip(page).nth(1).click();
  await inWindow(page, 'Remove photo').click();
  await toCaption(page);
  await inWindow(page, 'Back').click();
  await expect(inWindow(page, 'Add more')).toBeVisible();
});

test('[018-AC22] the filters and the settings work from the keyboard', async ({ page }) => {
  await openLooks(page);
  await radio(page, 'No filter').focus();
  await page.keyboard.press('ArrowRight');
  await expect(radio(page, 'Clear')).toBeChecked();
  await slider(page, 'Saturation').focus();
  await page.keyboard.press('Home');
  await expect(slider(page, 'Saturation')).toHaveValue('-100');
  await expect.poll(async () => spread(await middle(frame(page)))).toBeLessThan(8);
});

for (const [language, t] of Object.entries({ en, ru })) {
  for (const theme of ['light', 'dark']) {
    test(`[018-AC22] in ${language} the step with the filters fits and is readable (${theme})`, async ({ page }) => {
      test.setTimeout(60_000);
      await prefer(page.request, { locale: language, theme });
      await page.goto('/reels');
      await page.getByRole('button', { name: new RegExp(`^(${t['create.open']}|${t['create.item']})$`) }).first().click();
      const window = page.getByRole('dialog', { name: t['create.title'] });
      const chooser = page.waitForEvent('filechooser');
      await window.getByRole('button', { name: t['create.select'] }).click();
      await (await chooser).setFiles([redOne, blueOne]);
      await window.getByRole('button', { name: t['create.next'], exact: true }).click();
      await expect(window.getByRole('group', { name: t['look.filters'] })).toBeVisible();
      for (const width of [360, 414, 767, 768, 1024, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        // the window and everything in it that would scroll sideways
        const extra = await window.evaluate((box) =>
          Math.max(...[box, ...box.querySelectorAll('*')].filter((one) => getComputedStyle(one).overflowX === 'auto').map((one) => one.scrollWidth - one.clientWidth)),
        );
        expect(extra, `${width}px`).toBeLessThanOrEqual(1);
      }
      expect(await lowContrast(page)).toEqual([]);
    });
  }
}
