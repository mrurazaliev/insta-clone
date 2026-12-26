import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';

export type Picture = { name: string; mimeType: string; buffer: Buffer };

export const picture = (name: string, buffer: Buffer): Picture => ({ name, mimeType: 'image/png', buffer });

// a photo from the folder e2e/photos
export const file = (name: string, mimeType: string) => ({ name, mimeType, buffer: readFileSync(new URL(`./photos/${name}`, import.meta.url)) });

export const createWindow = (page: Page) => page.getByRole('dialog', { name: 'Create new post' });
// the photos in the window, each is a button that selects it
export const strip = (page: Page) => createWindow(page).getByRole('list').getByRole('button');
export const names = (page: Page) => strip(page).evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')));

// at 768 px and wider the name of the button depends on the width
export const createButton = (page: Page) => page.getByRole('button', { name: /^(Create post|Post)$/ }).first();

export async function openWindow(page: Page, path = '/reels') {
  await page.goto(path);
  await createButton(page).click();
}

// chooses files with whatever button the window has for it
export async function choose(page: Page, files: Picture[]) {
  const chooser = page.waitForEvent('filechooser');
  await createWindow(page).getByRole('button', { name: /^(Select from device|Add more)$/ }).click();
  await (await chooser).setFiles(files);
}

// drops files on the window of a post or another one, as from a folder of the computer
export async function drop(page: Page, files: Picture[], target: Locator = createWindow(page)) {
  const data = await page.evaluateHandle((list) => {
    const transfer = new DataTransfer();
    for (const { name, mimeType, base64 } of list) {
      transfer.items.add(new File([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], name, { type: mimeType }));
    }
    return transfer;
  }, files.map(({ name, mimeType, buffer }) => ({ name, mimeType, base64: buffer.toString('base64') })));
  for (const event of ['dragenter', 'dragover', 'drop']) await target.dispatchEvent(event, { dataTransfer: data });
}

export const frame = (page: Page) => createWindow(page).getByRole('group', { name: /\.(png|jpg|webp)$/ });
export const zoom = (page: Page) => createWindow(page).getByRole('slider', { name: 'Zoom' });
export const shape = (page: Page, name: string) => createWindow(page).getByRole('radio', { name, exact: true });
export const chooseShape = (page: Page, name: string) => createWindow(page).getByText(name, { exact: true }).click();

// moves the photo in the frame by shares of the frame
export async function drag(page: Page, right: number, down = 0) {
  const { x, y, width, height } = (await frame(page).boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * (0.5 + right / 2), y + height * (0.5 + down / 2));
  await page.mouse.move(x + width * (0.5 + right), y + height * (0.5 + down));
  await page.mouse.up();
}

export const caption = (page: Page) => createWindow(page).getByRole('textbox', { name: 'Caption' });
export const inWindow = (page: Page, name: string) => createWindow(page).getByRole('button', { name, exact: true });

export const looks = (page: Page) => createWindow(page).getByRole('group', { name: 'Filters' });

// from the order of the photos to the caption: a post of videos alone has no filters between them
export async function toCaption(page: Page) {
  await inWindow(page, 'Next').click();
  await looks(page).or(caption(page)).waitFor();
  if (await looks(page).isVisible()) await inWindow(page, 'Next').click();
  await caption(page).waitFor();
}

// from the caption to the order of the photos
export async function toOrder(page: Page) {
  await inWindow(page, 'Back').click();
  if (await looks(page).isVisible()) await inWindow(page, 'Back').click();
  await inWindow(page, 'Add more').waitFor();
}

// chooses photos and goes on to the caption
export async function openCaption(page: Page, files: Picture[], path = '/reels') {
  await openWindow(page, path);
  await choose(page, files);
  await strip(page).nth(files.length - 1).waitFor();
  await toCaption(page);
}
