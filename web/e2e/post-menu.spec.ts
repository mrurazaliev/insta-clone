import { expect, test, webUrl } from './fixtures';
import { editWindow, menuItem, openOwn, options, places, postMenu, posts } from './own-post';
import { fakeFeed, madeUpPost } from './posts';
import { fakeReels, madeUpReel, shownReel } from './reels';

test('[018-AC1] «…» stands on a post of another person and on a Reel', async ({ page }) => {
  await fakeFeed(page, [madeUpPost(1), { ...madeUpPost(2), own: true }]);
  await page.goto('/');
  await options(page).first().click();
  await expect(postMenu(page).getByRole('button')).toHaveText(['Go to post', 'Copy link', 'Cancel']);
  await menuItem(page, 'Cancel').click();
  await options(page).last().click();
  await expect(postMenu(page).getByRole('button')).toHaveText(['Delete', 'Edit', 'Go to post', 'Copy link', 'Cancel']);

  await fakeReels(page, [madeUpReel(1)]);
  await page.goto('/reels');
  await shownReel(page).getByRole('button', { name: 'Post options' }).click();
  // a Reel has a menu of its own at the button (038)
  await expect(page.getByRole('menu').getByRole('menuitem', { name: 'Go to post' })).toBeVisible();
  await expect(page.getByRole('menu').getByRole('menuitem', { name: 'Copy link' })).toBeVisible();
});

test('[018-AC2] «Go to post» opens it, «Back» leads to the feed', async ({ page, account }) => {
  const { id } = await openOwn(page, account!.username);
  await options(page).click();
  await menuItem(page, 'Go to post').click();
  await expect(page).toHaveURL(`/p/${id}`);
  await expect(postMenu(page)).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Post', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(posts(page)).toHaveCount(1);
});

test('[018-AC3] the whole address is copied, and a refusal of the browser is said', async ({ page, context, account }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { id } = await openOwn(page, account!.username);
  await options(page).click();
  await menuItem(page, 'Copy link').click();
  await expect(postMenu(page).getByRole('status')).toHaveText('Link copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${webUrl}/p/${id}`);
  await menuItem(page, 'Cancel').click();

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'));
  });
  await options(page).click();
  await menuItem(page, 'Copy link').click();
  await expect(postMenu(page).getByRole('alert')).toHaveText("Couldn't copy the link.");
  await expect(postMenu(page).getByText('Link copied')).toHaveCount(0);
});

for (const place of places) {
  test(`[018-AC4] every way to close the menu leaves the page and the focus as they were (${place})`, async ({ page, account }) => {
    await openOwn(page, account!.username, place);
    const address = page.url();
    const ways = [
      () => menuItem(page, 'Cancel').click(),
      () => page.keyboard.press('Escape'),
      () => page.goBack(),
      () => page.mouse.click(5, 5),
    ];
    for (const close of ways) {
      await options(page).click();
      // Radix hears a press outside only from a timer after the window has taken the focus, a few milliseconds later
      await expect(postMenu(page).locator(':focus')).toHaveCount(1);
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve)));
      await close();
      await expect(postMenu(page)).toHaveCount(0);
      await expect(page).toHaveURL(address);
      await expect(options(page)).toBeFocused();
    }
  });
}

test('[018-AC5] the window that was chosen returns the focus to «…», and «Back» closes only it', async ({ page, account }) => {
  await openOwn(page, account!.username);
  await options(page).click();
  await menuItem(page, 'Edit').click();
  await expect(editWindow(page)).toBeVisible();
  await expect(postMenu(page)).toHaveCount(0);
  await page.goBack();
  await expect(editWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/');
  await expect(options(page)).toBeFocused();
});
