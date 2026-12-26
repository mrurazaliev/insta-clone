import { expect, type Locator, type Page } from './fixtures';

// Presses Tab until the element has the focus. The focus must not leave the window meanwhile.
export async function tabTo(page: Page, target: Locator, window?: Locator) {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
    if (window) expect(await window.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  }
  throw new Error('Tab does not reach it');
}
