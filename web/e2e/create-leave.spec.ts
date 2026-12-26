import type { Route } from '@playwright/test';
import { caption, choose, createButton, createWindow, inWindow, names, openCaption, openWindow, picture, strip } from './create-window';
import { expect, test, type Page } from './fixtures';
import { png } from './pictures';
import { onlyPostsOf } from './posts';

const photo = picture('a.png', png(100, 100));
const question = (page: Page) => page.getByRole('alertdialog', { name: "Discard changes? If you leave, they won't be saved." });
const answer = (page: Page, name: 'Discard' | 'Cancel') => question(page).getByRole('button', { name, exact: true }).click();
// the page that was open before, to see where «Back» leads
const openAfterExplore = async (page: Page) => {
  await page.goto('/explore');
  await openWindow(page);
};

const ways = [
  ['the cross', (page: Page) => inWindow(page, 'Close').click()],
  ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ['«Back»', (page: Page) => page.evaluate(() => history.back())],
] as const;

for (const [name, leave] of ways) {
  test(`[005-AC25] ${name} asks before the photos are lost`, async ({ page }) => {
    await openAfterExplore(page);
    await choose(page, [photo]);
    await expect(strip(page)).toHaveCount(1);

    // twice: the guard works again after «Cancel»
    for (let i = 0; i < 2; i++) {
      await leave(page);
      await expect(question(page)).toBeVisible();
      await answer(page, 'Cancel');
      await expect(question(page)).toHaveCount(0);
      expect(await names(page)).toEqual(['a.png']);
      await expect(page).toHaveURL('/reels');
    }

    await leave(page);
    await answer(page, 'Discard');
    await expect(createWindow(page)).toHaveCount(0);
    await expect(page).toHaveURL('/reels');

    // the next window is empty, and «Back» leads where it did before
    await createButton(page).click();
    await expect(createWindow(page).getByText('Drag photos and videos here')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(createWindow(page)).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL('/explore');
  });

  test(`[005-AC25] ${name} closes an empty window at once`, async ({ page }) => {
    await openAfterExplore(page);
    await expect(createWindow(page)).toBeVisible();

    await leave(page);

    await expect(createWindow(page)).toHaveCount(0);
    await expect(question(page)).toHaveCount(0);
    await expect(page).toHaveURL('/reels');
    await expect(createButton(page)).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL('/explore');
  });
}

test('[005-AC25] a caption alone is asked about too', async ({ page }) => {
  await openCaption(page, [photo]);
  await caption(page).fill('a quiet evening');
  await inWindow(page, 'Back').click();
  await inWindow(page, 'Remove photo').click();
  await expect(createWindow(page).getByText('Drag photos and videos here')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(question(page)).toBeVisible();
});

test('[005-AC25] «Back» while the question is open does not leave the page', async ({ page }) => {
  await openWindow(page);
  await choose(page, [photo]);
  await expect(strip(page)).toHaveCount(1);

  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => history.back());
    await expect(question(page)).toBeVisible();
  }

  await expect(page).toHaveURL('/reels');
  await answer(page, 'Cancel');
  expect(await names(page)).toEqual(['a.png']);
});

test('[005-AC25] [005-AC71] after a lost answer the window can be closed', async ({ page }) => {
  await page.route('**/api/posts', (route) => route.abort('connectionreset'));
  await openCaption(page, [photo]);
  await inWindow(page, 'Share').click();
  await expect(inWindow(page, 'Try again')).toBeVisible();

  await inWindow(page, 'Close').click();
  await answer(page, 'Discard');

  await expect(createWindow(page)).toHaveCount(0);
});

test('[005-AC26] closing the tab calls the warning of the browser, but not with an empty window', async ({ page }) => {
  const warnings: string[] = [];
  page.on('dialog', (dialog) => {
    warnings.push(dialog.type());
    void dialog.accept();
  });
  await openWindow(page);
  await page.reload();
  expect(warnings).toEqual([]);

  await createButton(page).click();
  await choose(page, [photo]);
  await expect(strip(page)).toHaveCount(1);
  await page.reload();
  expect(warnings).toEqual(['beforeunload']);

  // after the window was closed there is nothing to warn about
  await createButton(page).click();
  await choose(page, [photo]);
  await expect(strip(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await answer(page, 'Discard');
  await page.reload();
  expect(warnings).toHaveLength(1);
});

test('[005-AC84] «Back» while the post is being sent changes nothing', async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  const held: Route[] = [];
  await page.route('**/api/photos*', (route) => void held.push(route));
  await page.goto('/explore');
  await openCaption(page, [photo]);
  await inWindow(page, 'Share').click();
  await expect.poll(() => held.length).toBe(1);

  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => history.back());
    await page.waitForTimeout(200);
    await expect(createWindow(page).getByText('Sharing… 0 of 1')).toBeVisible();
    await expect(question(page)).toHaveCount(0);
    await expect(page).toHaveURL('/reels');
  }

  await held[0]!.fallback();
  await expect(createWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('main').getByRole('article')).toHaveCount(1);
  // the window has left no step behind
  await page.goBack();
  await expect(page).toHaveURL('/reels');
  await page.goBack();
  await expect(page).toHaveURL('/explore');
});

test('[005-AC70] the question is answered from the keyboard, the focus goes back', async ({ page }) => {
  await openWindow(page);
  await choose(page, [photo]);
  await expect(strip(page)).toHaveCount(1);
  await inWindow(page, 'Remove photo').focus();

  await page.keyboard.press('Escape');
  await expect(question(page)).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Tab');
    expect(await question(page).evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
  }
  // Escape is «Cancel» here
  await page.keyboard.press('Escape');
  await expect(question(page)).toHaveCount(0);
  await expect(inWindow(page, 'Remove photo')).toBeFocused();

  await page.keyboard.press('Escape');
  await question(page).getByRole('button', { name: 'Discard' }).press('Enter');
  await expect(createWindow(page)).toHaveCount(0);
  await expect(createButton(page)).toBeFocused();
});
