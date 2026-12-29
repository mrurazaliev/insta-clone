import { expect, test, webUrl } from './fixtures';
import { bell, commentStory, empty, fakeList, main, put, rows } from './notifications';
import { publish } from './posts';
import { addComment, otherPerson } from './reactions';
import { publishStory } from './stories';

test('[017-AC1] [017-AC10] every kind of action is a row that opens what it is about, «Back» returns to the list', async ({ page, account, playwright }) => {
  const anna = await otherPerson(playwright);
  const post = await publish(page.request);
  const other = await publish(anna.request);
  const story = await publishStory(page.request);
  const mine = await addComment(page.request, other.id, 'A question');

  await put(anna.request, `profiles/${account!.username}/follow`);
  await put(anna.request, `posts/${post.id}/like`);
  await addComment(anna.request, post.id, 'What a sea');
  await put(anna.request, `posts/${post.id}/repost`);
  await put(anna.request, `posts/${other.id}/comments/${mine.id}/like`);
  const answer = await anna.request.post(`${webUrl}/api/posts/${other.id}/comments`, { data: { requestId: crypto.randomUUID(), text: 'An answer', answerTo: mine.id } });
  expect(answer.status()).toBe(201);
  await put(anna.request, `stories/${story.id}/view`);
  await put(anna.request, `stories/${story.id}/like`);
  await commentStory(anna.request, story.id, 'What a Story');

  await page.goto('/notifications');
  const expected = [
    ['commented on your Story:', 'What a Story', null],
    ['liked your Story', '', null],
    ['replied to you:', 'An answer', `/p/${other.id}`],
    ['liked your comment', '', `/p/${other.id}`],
    ['reposted your post', '', `/p/${post.id}`],
    ['commented:', 'What a sea', `/p/${post.id}`],
    ['liked your post', '', `/p/${post.id}`],
  ] as const;
  await expect(rows(page)).toHaveCount(8);
  for (const [i, [what, text, address]] of expected.entries()) {
    const row = rows(page).nth(i);
    await expect(row).toContainText(`${anna.username} ${what}${text && ` ${text}`} just now`);
    if (address) await expect(row.getByRole('link', { name: what, exact: true })).toHaveAttribute('href', address);
    else await expect(row.getByRole('button', { name: what, exact: true })).toBeVisible();
    await expect(row.getByRole('link', { name: anna.username, exact: true })).toHaveAttribute('href', `/${anna.username}`);
    expect(await row.locator('img').last().evaluate((photo: HTMLImageElement) => photo.decode().then(() => photo.naturalWidth))).toBeGreaterThan(0);
  }
  await expect(rows(page).last()).toContainText(`${anna.username} follows you now just now`);

  // a press anywhere in the row: the link lies over the text
  await rows(page).nth(5).getByText('What a sea').click({ force: true });
  await expect(page).toHaveURL(`/p/${post.id}`);
  await page.goBack();
  await expect(page).toHaveURL('/notifications');
  await expect(rows(page)).toHaveCount(8);

  await rows(page).nth(1).getByText('just now').click({ force: true });
  await expect(page.getByRole('img', { name: `Photo by ${account!.username}` })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('img', { name: `Photo by ${account!.username}` })).toHaveCount(0);
  await expect(page).toHaveURL('/notifications');
  await rows(page).last().getByRole('link', { name: anna.username }).click();
  await expect(page).toHaveURL(`/${anna.username}`);
});

test('[017-AC11] a deleted publication is unavailable and leads nowhere', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const post = await publish(page.request);
  await put(anna.request, `posts/${post.id}/like`);
  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).ok()).toBe(true);

  await page.goto('/notifications');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('liked your post');
  await expect(rows(page).getByText('Post unavailable', { exact: true })).toBeVisible();
  await expect(rows(page).getByRole('link')).toHaveCount(1);
  await expect(rows(page).getByRole('link')).toHaveAccessibleName(anna.username);
  await expect(rows(page).locator('img')).toHaveCount(0);
});

test('[017-AC11] [044-AC1] a deleted Story stays in the list, unavailable and without the comment', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const story = await publishStory(page.request);
  await put(anna.request, `stories/${story.id}/view`);
  await put(anna.request, `stories/${story.id}/like`);
  await commentStory(anna.request, story.id, 'What a Story');
  expect((await page.request.delete(`${webUrl}/api/stories/${story.id}`)).ok()).toBe(true);

  await page.goto('/notifications');
  await expect(rows(page)).toHaveCount(2);
  for (const [index, text] of ['commented on your Story:', 'liked your Story'].entries()) {
    const row = rows(page).nth(index);
    await expect(row).toContainText(text);
    await expect(row.getByText('Story unavailable', { exact: true })).toBeVisible();
    await expect(row.getByRole('button')).toHaveCount(0);
    await expect(row.getByRole('link')).toHaveCount(1);
    await expect(row.locator('img')).toHaveCount(0);
  }
  await expect(page.getByText('What a Story')).toHaveCount(0);
});

test('[017-AC4] [017-AC5] the next parts come while scrolling; one that failed is asked for again', async ({ page }) => {
  const server = await fakeList(page, 45);
  await page.goto('/notifications');
  await expect(rows(page)).toHaveCount(20);
  expect(server.asked).toEqual(['']);

  server.fails = true;
  await rows(page).last().scrollIntoViewIfNeeded();
  const again = main(page).getByRole('button', { name: 'Try again' });
  await expect(again).toBeVisible();
  await expect(rows(page)).toHaveCount(20);

  server.fails = false;
  await again.click();
  await expect(rows(page)).toHaveCount(40);
  await expect(again).toHaveCount(0);
  await rows(page).last().scrollIntoViewIfNeeded();
  await expect(rows(page)).toHaveCount(45);
  await expect(rows(page).last()).toContainText('comment 45');
});

test('[017-AC5] nothing yet: it says so and helps to find people', async ({ page }) => {
  await page.goto('/notifications');
  await expect(empty(page)).toBeVisible();
  await expect(bell(page)).toHaveAccessibleName('Notifications');
  await main(page).getByRole('link', { name: 'Find people' }).click();
  await expect(page).toHaveURL('/search');
});
