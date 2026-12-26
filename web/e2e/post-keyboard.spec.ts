import { caption, createButton, createWindow, inWindow, looks, picture } from './create-window';
import { expect, test } from './fixtures';
import { tabTo } from './keyboard';
import { deleteQuestion, editWindow, field, menuItem, postMenu, options, posts, save } from './own-post';
import { png } from './pictures';
import { onlyPostsOf } from './posts';
import { fakeTray } from './stories';

test('[005-AC70] a post is created, edited and deleted with the keyboard only', async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  // the Stories of the other tests would stand between the menu and the post
  await fakeTray(page, []);
  await page.goto('/search');
  const main = page.getByRole('main');

  // creating
  await tabTo(page, createButton(page));
  await page.keyboard.press('Enter');
  await expect(createWindow(page)).toBeVisible();
  // listens in time: Enter is faster than the start of listening
  const chooser = page.waitForEvent('filechooser');
  await tabTo(page, inWindow(page, 'Select from device'), createWindow(page));
  await page.keyboard.press('Enter');
  await (await chooser).setFiles([picture('a.png', png(300, 300)), picture('b.png', png(300, 300))]);
  await expect(inWindow(page, 'Next')).toBeEnabled();
  await tabTo(page, inWindow(page, 'Move later'), createWindow(page));
  await page.keyboard.press('Enter');
  await tabTo(page, inWindow(page, 'Next'), createWindow(page));
  await page.keyboard.press('Enter');
  // past the filters
  await expect(looks(page)).toBeVisible();
  await tabTo(page, inWindow(page, 'Next'), createWindow(page));
  await page.keyboard.press('Enter');
  await tabTo(page, caption(page), createWindow(page));
  await page.keyboard.type('from the keyboard');
  await tabTo(page, inWindow(page, 'Share'), createWindow(page));
  await page.keyboard.press('Enter');
  await expect(createWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL('/');
  await expect(posts(page)).toHaveCount(1);
  // the button «Create post» is still in the menu
  await expect(createButton(page)).toBeFocused();

  // editing
  await tabTo(page, options(page));
  await page.keyboard.press('Enter');
  await tabTo(page, menuItem(page, 'Edit'), postMenu(page));
  await page.keyboard.press('Enter');
  await tabTo(page, field(page), editWindow(page));
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' only');
  await tabTo(page, save(page), editWindow(page));
  await page.keyboard.press('Enter');
  await expect(editWindow(page)).toHaveCount(0);
  await expect(posts(page).getByRole('paragraph')).toHaveText('from the keyboard only');
  await expect(options(page)).toBeFocused();

  // deleting
  await page.keyboard.press('Enter');
  await expect(menuItem(page, 'Delete')).toBeFocused();
  await page.keyboard.press('Enter');
  const yes = deleteQuestion(page).getByRole('button', { name: 'Delete' });
  // a careless Enter does not delete anything
  await expect(deleteQuestion(page).getByRole('button', { name: 'Cancel' })).toBeFocused();
  await tabTo(page, yes, deleteQuestion(page));
  await page.keyboard.press('Enter');
  await expect(posts(page)).toHaveCount(0);
  await expect(main).toBeFocused();
});
