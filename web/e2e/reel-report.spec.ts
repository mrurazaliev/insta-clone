import { expect, test, type Page } from './fixtures';
import { serverError } from './panels';
import { fakeReels, madeUpReel, openReels, shownReel } from './reels';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Report' });

async function open(page: Page) {
  await fakeReels(page, [madeUpReel(1)]);
  await openReels(page);
  await shownReel(page).getByRole('button', { name: 'Post options' }).click();
  await page.getByRole('menuitem', { name: 'Report' }).click();
  await expect(dialog(page)).toBeVisible();
}

test('[038-AC9] a reason sends the report, and the window says thanks', async ({ page }) => {
  const sent: unknown[] = [];
  await page.route('**/api/posts/post-1/report', (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  await open(page);
  const names = ['Spam', 'Bullying or harassment', 'Violence', 'Nudity', 'Something else'];
  for (const name of names) await expect(dialog(page).getByRole('button', { name, exact: true })).toBeVisible();

  await dialog(page).getByRole('button', { name: 'Violence' }).click();
  await expect(dialog(page).getByRole('status')).toHaveText("Thanks, we've received your report");
  expect(sent).toEqual([{ reason: 'violence' }]);

  await dialog(page).getByRole('button', { name: 'Close' }).last().click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page).toHaveURL('/reels');
  await expect(shownReel(page).getByRole('button', { name: 'Post options' })).toBeFocused();
});

test('[038-AC10] a report that failed is said and sent again; «Back» closes the window', async ({ page }) => {
  await page.route('**/api/posts/post-1/report', serverError);
  await open(page);
  await dialog(page).getByRole('button', { name: 'Spam' }).click();
  await expect(dialog(page).getByRole('alert')).toBeVisible();

  await page.unroute('**/api/posts/post-1/report');
  await page.route('**/api/posts/post-1/report', (route) => route.fulfill({ status: 204 }));
  await dialog(page).getByRole('button', { name: 'Try again' }).click();
  await expect(dialog(page).getByRole('status')).toBeVisible();
  await page.goBack();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page).toHaveURL('/reels');
});
