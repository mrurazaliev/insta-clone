import type { Locator } from '@playwright/test';
import { picture } from './create-window';
import { expect, test } from './fixtures';
import { tabTo } from './keyboard';
import { comments, commentsPanel, deleteQuestion, field, savedComments, send, viewersPanel } from './panels';
import { blue, png, red } from './pictures';
import { onlyPostsOf } from './posts';
import { fakeTray, inStoryWindow, inViewer, newAuthor, openPhoto, own, plus, savedStories, storyWindow, viewer } from './stories';

test('[010-AC105] a Story is published, watched and deleted with the keyboard only', async ({ page, account, playwright }) => {
  const friend = await newAuthor(playwright, []);
  await onlyPostsOf(page, account!.username);
  // the Stories of the other tests would stand in the row
  await fakeTray(page, []);
  await page.goto('/');
  const press = async (target: Locator, window?: Locator) => {
    await tabTo(page, target, window);
    await page.keyboard.press('Enter');
  };

  // publishing
  await press(plus(page));
  await expect(storyWindow(page)).toBeVisible();
  // listens in time: Enter is faster than the start of listening
  const chooser = page.waitForEvent('filechooser');
  await press(inStoryWindow(page, 'Select from device'), storyWindow(page));
  await (await chooser).setFiles(picture('red.png', png(90, 160)));
  await expect(inStoryWindow(page, 'Share')).toBeEnabled();
  await press(inStoryWindow(page, 'Mention'), storyWindow(page));
  await expect(storyWindow(page).getByRole('textbox', { name: 'Username' })).toBeFocused();
  await page.keyboard.type(friend.username);
  const hint = storyWindow(page).getByRole('list', { name: 'Username' }).getByRole('button');
  await expect(hint).toHaveCount(1);
  await press(hint, storyWindow(page));
  await expect(storyWindow(page).getByRole('group', { name: `@${friend.username}` })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await press(inStoryWindow(page, 'Share'), storyWindow(page));
  await expect(storyWindow(page)).toHaveCount(0);
  await expect(plus(page)).toBeFocused();
  const saved = await savedStories(page.request, account!.username);
  expect(saved.map(({ mentions }) => mentions.map(({ username }) => username))).toEqual([[friend.username]]);

  // watching
  await page.keyboard.press('Shift+Tab');
  await expect(own(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await press(inViewer(page, 'Pause'), viewer(page));
  await expect(inViewer(page, 'Play')).toBeFocused();
  await press(inViewer(page, 'Seen by 0'), viewer(page));
  await expect(viewersPanel(page)).toBeVisible();
  await page.keyboard.press('Tab');
  expect(await viewersPanel(page).evaluate((panel) => panel.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(viewersPanel(page)).toHaveCount(0);
  await expect(inViewer(page, 'Seen by 0')).toBeFocused();

  // deleting
  await press(inViewer(page, 'Story options'), viewer(page));
  await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeFocused();
  await page.keyboard.press('Enter');
  const question = page.getByRole('alertdialog');
  // a careless Enter does not delete anything
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await press(question.getByRole('button', { name: 'Delete' }), question);
  await expect(question).toHaveCount(0);
  await expect(viewer(page)).toHaveCount(0);
  await expect(own(page)).toBeFocused();
  expect(await savedStories(page.request, account!.username)).toEqual([]);
});

test('[010-AC105] a Story is liked and commented with the keyboard only', async ({ page, playwright }) => {
  const { username, stories, request } = await newAuthor(playwright, [[red], [blue]]);
  await page.goto(`/stories/${username}`);
  const press = async (target: Locator, window: Locator) => {
    await tabTo(page, target, window);
    await page.keyboard.press('Enter');
  };

  await expect(openPhoto(page)).toBeVisible();
  await press(inViewer(page, 'Pause'), viewer(page));
  const first = await openPhoto(page).getAttribute('src');
  await page.keyboard.press('ArrowRight');
  await expect(openPhoto(page)).not.toHaveAttribute('src', first!);
  await page.keyboard.press('ArrowLeft');
  await expect(openPhoto(page)).toHaveAttribute('src', first!);

  await press(inViewer(page, 'Like'), viewer(page));
  await expect(inViewer(page, 'Unlike')).toBeFocused();

  await press(inViewer(page, 'Comments: 0'), viewer(page));
  await expect(commentsPanel(page)).toBeVisible();
  await tabTo(page, field(page), commentsPanel(page));
  await page.keyboard.type('from the keyboard');
  await press(send(page), commentsPanel(page));
  await expect(comments(page)).toHaveCount(1);
  await expect(field(page)).toBeFocused();
  expect(await savedComments(request, stories[0]!.id)).toEqual(['from the keyboard']);

  await press(comments(page).getByRole('button', { name: 'Delete comment' }), commentsPanel(page));
  await expect(deleteQuestion(page).getByRole('button', { name: 'Cancel' })).toBeFocused();
  await press(deleteQuestion(page).getByRole('button', { name: 'Delete' }), deleteQuestion(page));
  await expect(deleteQuestion(page)).toHaveCount(0);
  await expect(comments(page)).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(commentsPanel(page)).toHaveCount(0);
  await expect(inViewer(page, 'Comments: 0')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
});
