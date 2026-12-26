import { photos } from './discovery';
import { caption, createWindow, inWindow, openCaption, picture, strip } from './create-window';
import { expect, test, webUrl, type Page } from './fixtures';
import { choose, editWindow, field, openOwn, places, posts, save } from './own-post';
import { png } from './pictures';
import { fakeFeed, madeUpPost, onlyPostsOf } from './posts';
import { otherPerson } from './reactions';
import { openReelWith, reelWindow, shareReel, shownReel } from './reels';
import { clip } from './videos';

const mark = (page: Page) => page.getByRole('switch', { name: 'AI content' });
const openTexts = (page: Page) => page.getByRole('dialog').getByText('Alt text', { exact: true }).click();
const textOf = (page: Page, n: number) => page.getByRole('textbox', { name: `Alt text of photo ${n}`, exact: true });

for (const place of places) {
  test(`[018-AC6] «Edited» stands beside the date after a new caption (${place})`, async ({ page, account }) => {
    await openOwn(page, account!.username, place);
    await expect(posts(page).getByText('Edited', { exact: true })).toHaveCount(0);
    await choose(page, 'Edit');
    await field(page).fill('a new caption');
    await save(page).click();
    await expect(editWindow(page)).toHaveCount(0);
    await expect(posts(page).getByText('Edited', { exact: true })).toBeVisible();
    await page.reload();
    await expect(posts(page).getByText('Edited', { exact: true })).toBeVisible();
  });
}

test('[018-AC7] saving the same words sends nothing and does not mark the post', async ({ page, account }) => {
  await openOwn(page, account!.username);
  await choose(page, 'Edit');
  await field(page).fill('  the old caption ');
  await save(page).click();
  await expect(editWindow(page)).toHaveCount(0);
  await expect(posts(page).getByText('Edited', { exact: true })).toHaveCount(0);
});

test('[018-AC8] the mark of AI is put on in the window of a new post and taken off when editing', async ({ page, account, playwright }) => {
  await onlyPostsOf(page, account!.username);
  await openCaption(page, [picture('one.png', png(300, 300))]);
  await expect(mark(page)).not.toBeChecked();
  await mark(page).check();
  await inWindow(page, 'Share').click();
  await expect(createWindow(page)).toHaveCount(0);
  await expect(posts(page).getByText('AI content')).toBeVisible();

  const anna = await otherPerson(playwright);
  const { posts: seen } = await (await anna.request.get(`${webUrl}/api/profiles/${account!.username}/posts`)).json();
  expect(await (await anna.request.get(`${webUrl}/api/posts/${seen[0].id}`)).json()).toMatchObject({ isAi: true, isEdited: false });

  await choose(page, 'Edit');
  await expect(mark(page)).toBeChecked();
  await mark(page).uncheck();
  await save(page).click();
  await expect(posts(page).getByText('AI content')).toHaveCount(0);
  await expect(posts(page).getByText('Edited', { exact: true })).toBeVisible();
});

test('[018-AC8] the mark of AI is put on a new Reel', async ({ page, account }) => {
  await openReelWith(page, clip('tall.mp4'));
  await mark(page).check();
  await shareReel(page);
  await expect(reelWindow(page)).toHaveCount(0, { timeout: 20_000 });
  const { posts: made } = await (await page.request.get(`${webUrl}/api/profiles/${account!.username}/posts`)).json();
  await page.goto(`/p/${made[0].id}`);
  await expect(posts(page).getByText('AI content')).toBeVisible();
  // the newest Reel is the first
  await page.route('**/api/reels', async (route) => {
    const response = await route.fetch();
    const { posts: all } = await response.json();
    await route.fulfill({ response, json: { posts: all.filter((post: { own: boolean }) => post.own), next: null } });
  });
  await page.goto('/reels');
  await expect(shownReel(page).getByText('AI content')).toBeVisible();
});

test('[018-AC9] [018-AC10] the text of a photo goes with it when the photos change places', async ({ page, account }) => {
  await onlyPostsOf(page, account!.username);
  await openCaption(page, [picture('one.png', png(300, 300)), picture('two.png', png(300, 300))]);
  await openTexts(page);
  await textOf(page, 1).fill('a cat');
  await inWindow(page, 'Back').click();
  await inWindow(page, 'Move later').click();
  await expect(strip(page)).toHaveCount(2);
  await inWindow(page, 'Next').click();
  await openTexts(page);
  await expect(textOf(page, 1)).toHaveValue('');
  await expect(textOf(page, 2)).toHaveValue('a cat');
  await inWindow(page, 'Share').click();
  await expect(createWindow(page)).toHaveCount(0);

  const shown = posts(page).getByRole('img');
  await expect(shown.and(page.getByAltText(`Photo 1 of 2 by ${account!.username}`))).toBeVisible();
  await page.getByRole('button', { name: 'Next photo' }).click();
  await expect(posts(page).getByRole('img', { name: 'a cat', exact: true })).toBeVisible();
});

test('[018-AC9] [018-AC10] [018-AC21] a text written later names the photo everywhere, HTML in it is only text', async ({ page, account }) => {
  await openOwn(page, account!.username);
  await choose(page, 'Edit');
  await openTexts(page);
  await textOf(page, 1).fill('<b>a cat</b>');
  await save(page).click();
  await expect(editWindow(page)).toHaveCount(0);
  await expect(posts(page).getByRole('img', { name: '<b>a cat</b>', exact: true })).toBeVisible();
  // those who see the photo would not find the difference
  await expect(posts(page).getByText('Edited', { exact: true })).toHaveCount(0);
  await page.goto(`/${account!.username}`);
  await expect(photos(page).getByRole('img', { name: '<b>a cat</b>', exact: true })).toBeVisible();
});

test('[018-AC11] a text that is too long is not sent and not cut', async ({ page }) => {
  await fakeFeed(page, [madeUpPost(1, { own: true, alts: [''] })]);
  const sent: string[] = [];
  page.on('request', (request) => request.method() === 'PATCH' && sent.push(request.url()));
  await page.goto('/');
  await choose(page, 'Edit');
  await openTexts(page);
  await textOf(page, 1).fill('a'.repeat(501));
  await expect(page.getByRole('alert').filter({ hasText: 'No more than 500 characters, now 501' })).toBeVisible();
  // closed, it opens at the error
  await openTexts(page);
  await expect(textOf(page, 1)).toBeHidden();
  await save(page).click();
  await expect(textOf(page, 1)).toBeFocused();
  await expect(textOf(page, 1)).toHaveValue('a'.repeat(501));
  expect(sent).toEqual([]);
});

test('[018-AC20] what was not saved or sent stays in the window', async ({ page, account }) => {
  await openOwn(page, account!.username);
  await page.route('**/api/posts/*', (route) => (route.request().method() === 'PATCH' ? route.fulfill({ status: 500, json: { code: 'server_error' } }) : route.fallback()));
  await choose(page, 'Edit');
  await mark(page).check();
  await openTexts(page);
  await textOf(page, 1).fill('a cat');
  await save(page).click();
  await expect(editWindow(page).getByRole('alert')).toBeVisible();
  await expect(mark(page)).toBeChecked();
  await expect(textOf(page, 1)).toHaveValue('a cat');
  await page.unroute('**/api/posts/*');
  await save(page).click();
  await expect(editWindow(page)).toHaveCount(0);
  await expect(posts(page).getByText('AI content')).toBeVisible();

  await openCaption(page, [picture('one.png', png(300, 300))]);
  await caption(page).fill('words');
  await mark(page).check();
  await openTexts(page);
  await textOf(page, 1).fill('a dog');
  await page.route('**/api/posts', (route) => route.fulfill({ status: 429, json: { code: 'too_many_requests' } }));
  await inWindow(page, 'Share').click();
  await expect(createWindow(page).getByRole('alert')).toBeVisible();
  await expect(caption(page)).toHaveValue('words');
  await expect(mark(page)).toBeChecked();
  await expect(textOf(page, 1)).toHaveValue('a dog');
});

test('[018-AC9] a video among the photos has no alternative text, and the photo after it keeps its number', async ({ page }) => {
  const post = madeUpPost(1);
  const photos = [post.photos[0]!, post.photos[0]!];
  await fakeFeed(page, [{ ...post, own: true, photos, alts: ['', 'a cat'], videos: [{ link: '/no.mp4', hasSound: false }, null] }]);
  await page.goto('/');
  await choose(page, 'Edit');
  await openTexts(page);
  await expect(textOf(page, 2)).toHaveValue('a cat');
  await expect(textOf(page, 1)).toHaveCount(0);
});
