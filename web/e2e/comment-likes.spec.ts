import { expect, test, webUrl, type Page } from './fixtures';
import { serverError } from './panels';
import { publish } from './posts';
import { addComment, comments, otherPerson } from './reactions';

const heart = (page: Page) => comments(page).getByRole('button', { name: 'Like the comment', exact: true });
const redHeart = (page: Page) => comments(page).getByRole('button', { name: 'Unlike the comment', exact: true });
const number = (page: Page) => comments(page).getByText(/^Likes: /);

test('[024-AC1] a comment is liked and the like is taken back at once; zero is not shown', async ({ page, playwright }) => {
  const other = await otherPerson(playwright);
  const { id } = await publish(page.request);
  const comment = await addComment(other.request, id, 'hello');
  await page.goto(`/p/${id}`);
  await expect(number(page)).toHaveCount(0);

  await heart(page).click();
  await expect(redHeart(page)).toBeFocused();
  await expect(number(page)).toHaveText('Likes: 1');
  await expect.poll(async () => (await comment1(page, id)).likes).toBe(1);
  await page.reload();
  await expect(redHeart(page)).toBeVisible();

  await other.request.put(`${webUrl}/api/posts/${id}/comments/${comment.id}/like`);
  await redHeart(page).click();
  // the number of the server: the other person likes it too
  await expect.poll(async () => (await comment1(page, id)).liked).toBe(false);
  await expect(number(page)).toHaveText('Likes: 1');
  await expect(heart(page)).toBeVisible();
});

test('[024-AC3] when it fails, the heart and the number return and the error is shown', async ({ page }) => {
  const { id } = await publish(page.request);
  await addComment(page.request, id, 'hello');
  const address = '**/api/posts/*/comments/*/like';
  await page.route(address, serverError);
  await page.goto(`/p/${id}`);

  await heart(page).click();
  await expect(comments(page).getByRole('alert')).toBeVisible();
  await expect(heart(page)).toBeVisible();
  await expect(number(page)).toHaveCount(0);

  await page.unroute(address);
  await heart(page).click();
  await expect(number(page)).toHaveText('Likes: 1');
  await expect(comments(page).getByRole('alert')).toHaveCount(0);
});

async function comment1(page: Page, post: string) {
  const { comments } = await (await page.request.get(`${webUrl}/api/posts/${post}/comments`)).json();
  return comments[0] as { likes: number; liked: boolean };
}
