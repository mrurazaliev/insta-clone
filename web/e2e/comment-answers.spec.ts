import type { APIRequestContext } from '@playwright/test';
import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { serverError } from './panels';
import { publish } from './posts';
import { addComment, alert, comments, commentsButton, field, otherPerson, savedPost, section, send } from './reactions';

const button = (page: Page, name: string | RegExp) => section(page).getByRole('button', { name });
// a comment holds its answers, so the last one with this text is the answer itself
const item = (page: Page, text: string) => comments(page).filter({ hasText: text }).last();
const show = (page: Page, n: number) => button(page, `View replies (${n})`);
const hide = (page: Page) => button(page, 'Hide replies');
const answersAddress = '**/api/posts/*/comments/*/answers*';

async function answer(request: APIRequestContext, post: string, answerTo: string, text: string) {
  const res = await request.post(`${webUrl}/api/posts/${post}/comments`, { data: { requestId: crypto.randomUUID(), text, answerTo } });
  if (res.status() !== 201) throw new Error(`an answer was answered ${res.status()}`);
  return (await res.json()) as { id: string };
}

async function open(page: Page, answers = 0) {
  const { id } = await publish(page.request);
  const comment = await addComment(page.request, id, 'the comment');
  for (let i = 1; i <= answers; i++) await answer(page.request, id, comment.id, `answer ${i}`);
  await page.goto(`/p/${id}`);
  await expect(comments(page)).toHaveCount(1);
  return { id, comment: comment.id };
}

test('[024-AC4] [024-AC5] [024-AC8] a comment and an answer are answered, both stand under the comment', async ({ page, account }) => {
  const { id } = await open(page);
  const name = account!.username;
  await field(page).fill('written before');

  await button(page, `Reply to ${name}`).click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue(`@${name} written before`);
  await expect(section(page).getByText(`Replying to ${name}`)).toBeVisible();
  await button(page, 'Cancel the reply').click();
  await expect(field(page)).toHaveValue('written before');
  await expect(section(page).getByText(`Replying to ${name}`)).toHaveCount(0);

  await field(page).fill('');
  await button(page, `Reply to ${name}`).click();
  await page.keyboard.type('first');
  await page.keyboard.press('Enter');
  await expect(item(page, 'first')).toBeInViewport();
  await expect(comments(page)).toHaveCount(2);
  await expect(hide(page)).toBeVisible();
  await expect(commentsButton(page, 2)).toBeVisible();
  await expect(field(page)).toHaveValue('');

  await item(page, 'first').getByRole('button', { name: `Reply to ${name}` }).click();
  await page.keyboard.type('second');
  await page.keyboard.press('Enter');
  await expect(comments(page)).toHaveCount(3);
  await expect(comments(page).nth(1)).toContainText('first');
  await expect(comments(page).nth(2)).toContainText('second');
  expect((await savedPost(page.request, id)).comments).toBe(3);

  await page.reload();
  await expect(show(page, 2)).toBeVisible();
});

test('[024-AC6] answers are unfolded from old to new and folded again; one can be liked', async ({ page }) => {
  await open(page, 3);
  await expect(commentsButton(page, 4)).toBeVisible();

  await show(page, 3).click();
  await expect(comments(page)).toHaveCount(4);
  for (const n of [1, 2, 3]) await expect(comments(page).nth(n)).toContainText(`answer ${n}`);
  await item(page, 'answer 2').getByRole('button', { name: 'Like the comment' }).click();
  await expect(item(page, 'answer 2').getByText('Likes: 1')).toBeVisible();

  await hide(page).click();
  await expect(comments(page)).toHaveCount(1);
  await show(page, 3).click();
  await expect(item(page, 'answer 2').getByText('Likes: 1')).toBeVisible();
});

test('[024-AC7] more than 20 answers come by a button, its error stands there and is repeated', async ({ page, playwright, account }) => {
  // 20 comments a minute are the limit of one person
  const other = await otherPerson(playwright);
  const { id, comment } = await open(page, 15);
  for (let i = 16; i <= 25; i++) await answer(other.request, id, comment, `answer ${i}`);
  await page.reload();
  await show(page, 25).click();
  await expect(comments(page)).toHaveCount(21);

  // one's own new answer is shown at once and does not come twice
  await comments(page).first().getByRole('button', { name: `Reply to ${account!.username}` }).first().click();
  await page.keyboard.type('the newest');
  await page.keyboard.press('Enter');
  await expect(comments(page)).toHaveCount(22);

  await page.route(answersAddress, serverError);
  await button(page, 'More replies').click();
  await expect(button(page, 'Try again')).toBeVisible();
  await expect(comments(page)).toHaveCount(22);
  await page.unroute(answersAddress);
  await button(page, 'Try again').click();
  await expect(comments(page)).toHaveCount(27);
  await expect(comments(page).last()).toContainText('the newest');
  await expect(comments(page).nth(25)).toContainText('answer 25');
  await expect(button(page, 'More replies')).toHaveCount(0);
});

test('[024-AC9] a comment is deleted with its answers, the question says so', async ({ page }) => {
  const { id } = await open(page, 2);
  await addComment(page.request, id, 'another');
  await page.reload();
  await show(page, 2).click();
  const question = page.getByRole('alertdialog');

  await item(page, 'answer 1').getByRole('button', { name: 'Delete comment' }).click();
  await expect(question).toContainText('Delete comment?');
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(commentsButton(page, 3)).toBeVisible();

  await comments(page).filter({ hasText: 'the comment' }).getByRole('button', { name: 'Delete comment' }).first().click();
  await expect(question).toContainText('Delete the comment and its replies?');
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(comments(page)).toHaveCount(1);
  await expect(commentsButton(page, 1)).toBeVisible();
  expect((await savedPost(page.request, id)).comments).toBe(1);
});

test('[024-AC10] the comment was deleted meanwhile: it is said and the text stays', async ({ page, account }) => {
  const { id, comment } = await open(page);
  await button(page, `Reply to ${account!.username}`).click();
  await page.keyboard.type('late');
  expect((await page.request.delete(`${webUrl}/api/posts/${id}/comments/${comment}`)).status()).toBe(204);

  await page.keyboard.press('Enter');

  await expect(alert(page)).toHaveText('The comment was deleted');
  await expect(field(page)).toHaveValue(`@${account!.username} late`);
});

test('[024-AC11] when the answer of the server is lost, the same sending does not make a second one', async ({ page, account }) => {
  const { id } = await open(page);
  let lost = false;
  await page.route('**/api/posts/*/comments', async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort();
  });
  await button(page, `Reply to ${account!.username}`).click();
  await page.keyboard.type('once');
  await page.keyboard.press('Enter');
  await expect(alert(page)).toBeVisible();
  await expect(field(page)).toHaveValue(`@${account!.username} once`);

  await send(page).click();

  await expect(comments(page)).toHaveCount(2);
  expect((await savedPost(page.request, id)).comments).toBe(2);
});

for (const [language, t] of Object.entries({ en, ru })) {
  test(`[024-AC14] in ${language} answers fit from 360 to 1920 px and are readable in both themes`, async ({ page }) => {
    const { id } = await publish(page.request);
    const { id: comment } = await addComment(page.request, id, 'word '.repeat(40));
    const { id: last } = await answer(page.request, id, comment, 'longwordwithoutspaces'.repeat(12));
    await page.request.put(`${webUrl}/api/posts/${id}/comments/${last}/like`);
    await prefer(page.request, { locale: language });

    for (const theme of ['light', 'dark']) {
      await prefer(page.request, { theme });
      await page.goto(`/p/${id}`);
      const list = page.getByRole('region', { name: t['comment.count'].replace('{n}', '2') });
      // with the keyboard only
      await list.getByRole('button', { name: t['comment.showAnswers'].replace('{n}', '1') }).focus();
      await page.keyboard.press('Enter');
      await expect(list.getByRole('listitem')).toHaveCount(2);
      await list.getByRole('button', { name: t['comment.answerTo'].split(' ')[0]! }).last().press('Enter');
      await expect(list.getByRole('textbox')).toBeFocused();

      for (const width of [360, 767, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(extra, `${theme} ${width}px`).toBeLessThanOrEqual(0);
        // the hearts are not pushed out of the column
        const box = (await list.getByRole('button', { name: t['comment.unlike'] }).boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      expect(await lowContrast(page), theme).toEqual([]);
    }
  });
}
