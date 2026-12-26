import { expect, prefer, type Page } from './fixtures';
import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { png } from './pictures';
import { fakeFeed, madeUpPosts } from './posts';

export type Language = 'en' | 'ru';

const longCaption = `${'слово word '.repeat(60)}\n${'longwordwithoutspaces'.repeat(12)}`;
const photo = (name: string) => ({ name, mimeType: 'image/png', buffer: png(60, 40) });

// Goes through every screen, window and question about posts, with the longest texts in them.
// The server is made up, so nothing is saved. `check` is called on each screen with its name.
export async function tourOfPosts(page: Page, language: Language, check: (screen: string) => Promise<void>) {
  const t = { en, ru }[language];
  await prefer(page.request, { locale: language });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  // the page of a post has a field for a comment too
  const caption = page.getByRole('dialog').getByRole('textbox');
  const waitForMotion = () => page.waitForTimeout(200);

  const own = madeUpPosts(3).map((post) => ({ ...post, own: true, author: 'a'.repeat(30), caption: longCaption }));
  await fakeFeed(page, own);
  await page.route('**/api/posts/*', (route) => {
    if (route.request().method() !== 'GET') return route.fulfill({ status: 500, json: { code: 'server_error' } });
    const post = own.find(({ id }) => route.request().url().endsWith(id));
    return post ? route.fulfill({ json: post }) : route.fulfill({ status: 404, json: { code: 'not_found' } });
  });

  await page.goto('/');
  await expect(page.getByRole('article')).toHaveCount(3);
  await check('feed');
  await page.goto('/p/none');
  await expect(page.getByText(t['post.unavailable'])).toBeVisible();
  await check('unavailable post');
  await page.goto(`/p/${own[0]!.id}`);
  await expect(page.getByRole('article')).toBeVisible();
  await check('page of a post');

  await button(t['post.options']).click();
  await page.getByRole('dialog').getByRole('button', { name: t['action.delete'] }).hover();
  await waitForMotion();
  await check('menu of a post');
  await page.getByRole('dialog').getByRole('button', { name: t['action.delete'] }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: t['action.delete'] }).click();
  await expect(page.getByText(t['post.deleteFailed'])).toBeVisible();
  await waitForMotion();
  await check('question about deleting, with an error');
  await button(t['action.cancel']).click();

  await button(t['post.options']).click();
  await page.getByRole('dialog').getByRole('button', { name: t['post.edit'] }).click();
  await caption.fill(`${longCaption}!`);
  await button(t['post.save']).click();
  await expect(page.getByText(t['error.save'])).toBeVisible();
  await waitForMotion();
  await check('editing, not saved');
  await caption.fill('a'.repeat(2201));
  await button(t['post.save']).click();
  await expect(page.getByText(t['post.captionLong'])).toBeVisible();
  // the old error is about another try
  await expect(page.getByText(t['error.save'])).toHaveCount(0);
  await check('editing, too long');
  await page.keyboard.press('Escape');
  await expect(page.getByText(t['post.discard'])).toBeVisible();
  await waitForMotion();
  await check('question about changes');
  await button(t['action.discard']).click();

  await page.goto('/reels');
  await page.getByRole('button', { name: new RegExp(`^(${t['create.open']}|${t['create.item']})$`) }).first().click();
  await expect(page.getByText(t['create.drop'])).toBeVisible();
  await check('choosing photos');
  const chooser = page.waitForEvent('filechooser');
  await button(t['create.select']).click();
  const bad = { name: `${'a-very-long-name-of-a-file-'.repeat(5)}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from('%PDF') };
  await (await chooser).setFiles([bad, ...Array.from({ length: 31 }, (_, i) => photo(`photo-${i}.png`))]);
  // the browser prepares every photo first
  await expect(page.getByRole('dialog').getByRole('list').last().getByRole('button')).toHaveCount(30, { timeout: 20_000 });
  await expect(page.getByText(t['create.tooMany'])).toBeVisible();
  await check('arranging 30 photos, some files refused');

  await button(t['create.next']).click();
  await page.getByRole('dialog').getByText(t['filter.old'], { exact: true }).click();
  await check('filters and settings');

  await button(t['create.next']).click();
  await caption.fill(longCaption);
  await page.route('**/api/photos*', (route) => route.fulfill({ status: 500, json: { code: 'server_error' } }));
  await button(t['create.share']).click();
  await expect(page.getByText(t['error.send'])).toBeVisible();
  await check('caption, not sent');
  await page.unroute('**/api/photos*');
  await page.route('**/api/photos*', () => {});
  await button(t['create.share']).click();
  await expect(page.getByRole('dialog').getByRole('status')).toBeVisible();
  await check('sending');
}
