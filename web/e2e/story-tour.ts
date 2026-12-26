import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { picture } from './create-window';
import { expect, prefer, type Page } from './fixtures';
import { serverError } from './panels';
import { png } from './pictures';
import type { Language } from './post-tour';
import { fakeStories } from './stories';

const longName = 'a'.repeat(30);
const otherLongName = 'w'.repeat(30);
// it stays as it was written, whatever the language of the site
const longComment = `${'слово word '.repeat(30)}\n${'longwordwithoutspaces'.repeat(12)}`;

const put = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));

// Goes through every screen, panel, menu and question about Stories, with the longest texts in them.
// The server is made up, so nothing is saved. `check` is called on each screen with its name.
export async function tourOfStories(page: Page, account: string, language: Language, check: (screen: string) => Promise<void>) {
  const t = { en, ru }[language];
  await prefer(page.request, { locale: language });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const question = page.getByRole('alertdialog');
  const waitForMotion = () => page.waitForTimeout(200);

  // the row
  const server = await fakeStories(page, { [longName]: 2, ...Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`author.${i}`, 1])) });
  server.stories[longName]![0]!.mentions = [{ username: otherLongName, x: 50, y: 50 }] as never;
  await page.goto('/');
  await expect(button(put(t['tray.author'], { username: longName }))).toBeVisible();
  await check('row');
  server.row.fails = true;
  await page.reload();
  await expect(page.getByText(t['tray.failed'])).toBeVisible();
  await check('row, not loaded');
  server.row.fails = false;
  await page.reload();

  // the window
  await button(t['tray.create']).click();
  await expect(page.getByText(t['newStory.drop'])).toBeVisible();
  await check('window');
  const chooser = page.waitForEvent('filechooser');
  await button(t['create.select']).click();
  await (await chooser).setFiles(picture(`${'a-very-long-name-of-a-file-'.repeat(5)}.png`, png(90, 160)));
  await expect(button(t['create.share'])).toBeEnabled();
  let names: string[] = [];
  await page.route('**/api/usernames*', (route) => route.fulfill({ json: { usernames: names } }));
  await button(t['newStory.mention']).click();
  await page.getByRole('dialog').getByRole('textbox').fill('x');
  await expect(page.getByText(t['newStory.nobody'])).toBeVisible();
  await check('window, nobody has this name');
  names = [otherLongName];
  await page.getByRole('dialog').getByRole('textbox').fill('w');
  await button(otherLongName).click();
  await page.route('**/api/story-files*', serverError);
  await button(t['create.share']).click();
  await expect(page.getByText(t['error.send'])).toBeVisible();
  await check('window, not sent');
  await page.keyboard.press('Escape');
  await expect(question).toBeVisible();
  await waitForMotion();
  await check('window, question');
  await button(t['action.discard']).click();

  // the viewer of another person's Story
  await page.route('**/api/stories/*/like', serverError);
  await page.route('**/api/stories/*/comments/*', serverError);
  await page.route('**/api/stories/*/comments*', (route) => {
    if (route.request().method() !== 'GET') return serverError(route);
    const comments = [longComment, 'ok'].map((text, i) => ({ id: `c${i}`, author: longName, authorAvatar: null, text, createdAt: new Date().toISOString(), mayDelete: true }));
    return route.fulfill({ json: { count: 2, comments, next: null } });
  });
  await button(put(t['tray.author'], { username: longName })).click();
  await button(t['story.pause']).click();
  await expect(page.getByText(`@${otherLongName}`)).toBeVisible();
  await check('viewer');
  await button(t['story.like']).click();
  await expect(page.getByText(t['error.send'])).toBeVisible();
  await check('viewer, like not saved');

  await page.getByRole('button', { name: put(t['comment.count'], { n: 0 }) }).click();
  await expect(page.getByRole('listitem').getByText(longComment)).toBeVisible();
  await page.getByRole('textbox', { name: t['comment.field'] }).fill('a'.repeat(2201));
  await expect(page.getByText(t['comment.long'])).toBeVisible();
  await waitForMotion();
  await check('comments, too long');
  await page.getByRole('textbox').fill(longComment);
  await button(t['comment.send']).click();
  await expect(page.getByRole('dialog').getByText(t['error.send'])).toBeVisible();
  await check('comments, not sent');
  await button(t['comment.delete']).first().click();
  await question.getByRole('button', { name: t['action.delete'] }).click();
  await expect(question.getByText(t['post.deleteFailed'])).toBeVisible();
  await waitForMotion();
  await check('comments, question about deleting, with an error');
  await question.getByRole('button', { name: t['action.cancel'] }).click();
  await page.keyboard.press('Escape');
  await expect(question).toBeVisible();
  await waitForMotion();
  await check('comments, question about the text');
  await button(t['action.discard']).click();

  // one's own Story
  await fakeStories(page, { [account]: 1 }, account);
  const viewers = [longName, otherLongName].map((username) => ({ username, liked: true }));
  await page.route('**/api/stories/*/viewers*', (route) => route.fulfill({ json: { views: 2, likes: 2, viewers, next: null } }));
  await page.route('**/api/stories/*', (route) => (route.request().method() === 'DELETE' ? serverError(route) : route.fallback()));
  await page.goto(`/stories/${account}`);
  await button(t['story.pause']).click();
  await check('viewer of one\'s own');
  await button(put(t['story.seen'], { n: 0 })).click();
  await expect(page.getByText(put(t['story.likes'], { n: 2 }))).toBeVisible();
  await waitForMotion();
  await check('viewers');
  await page.keyboard.press('Escape');
  await button(t['story.options']).click();
  await waitForMotion();
  await check('viewer, menu');
  await page.getByRole('menuitem', { name: t['action.delete'] }).click();
  await question.getByRole('button', { name: t['action.delete'] }).click();
  await expect(question.getByText(t['post.deleteFailed'])).toBeVisible();
  await waitForMotion();
  await check('viewer, question about deleting, with an error');

  await page.goto('/stories/nobody');
  await expect(page.getByText(t['story.unavailable'])).toBeVisible();
  await check('unavailable Story');
}
