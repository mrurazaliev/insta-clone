import { expect, test, type Page } from './fixtures';
import { createButton, createWindow } from './create-window';
import { choose, deleteQuestion, discard, editWindow, field, openOwn, options } from './own-post';

// A busy browser goes back in the history later than it was asked to.
const slowBack = (page: Page) =>
  page.evaluate(() => {
    const back = window.history.back.bind(window.history);
    window.history.back = () => void setTimeout(back, 1_000);
  });

// one window has closed, but its step is still in the history
async function closeQuestion(page: Page, username: string) {
  await openOwn(page, username);
  await slowBack(page);
  await choose(page, 'Delete');
  await deleteQuestion(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(deleteQuestion(page)).toHaveCount(0);
}

test('[023-AC19] a window opened right after another one stays, and «Back» closes only it', async ({ page, account }) => {
  await closeQuestion(page, account!.username);

  await choose(page, 'Edit caption');
  await field(page).fill('the new caption');
  await page.waitForTimeout(1_500);
  await expect(field(page)).toHaveValue('the new caption');

  await page.goBack();
  await discard(page).getByRole('button', { name: 'Discard' }).click();
  await expect(editWindow(page)).toHaveCount(0);
  await expect(options(page)).toBeVisible();
  await expect(page).toHaveURL('/');
});

test('[023-AC19] a window of another kind stays too', async ({ page, account }) => {
  await closeQuestion(page, account!.username);

  await createButton(page).click();
  const create = createWindow(page);
  await expect(create).toBeVisible();
  await page.waitForTimeout(1_500);
  await expect(create).toBeVisible();

  await page.goBack();
  await expect(create).toHaveCount(0);
  await expect(page).toHaveURL('/');
});
