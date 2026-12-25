import type { Page } from '@playwright/test';

export type Picture = { name: string; mimeType: string; buffer: Buffer };

export const picture = (name: string, buffer: Buffer): Picture => ({ name, mimeType: 'image/png', buffer });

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
  await createWindow(page).getByRole('button', { name: /^(Select from device|Add photos)$/ }).click();
  await (await chooser).setFiles(files);
}

// drops files on the middle of the window, as from a folder of the computer
export async function drop(page: Page, files: Picture[]) {
  const data = await page.evaluateHandle((list) => {
    const transfer = new DataTransfer();
    for (const { name, mimeType, base64 } of list) {
      transfer.items.add(new File([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], name, { type: mimeType }));
    }
    return transfer;
  }, files.map(({ name, mimeType, buffer }) => ({ name, mimeType, base64: buffer.toString('base64') })));
  for (const event of ['dragenter', 'dragover', 'drop']) await createWindow(page).dispatchEvent(event, { dataTransfer: data });
}
