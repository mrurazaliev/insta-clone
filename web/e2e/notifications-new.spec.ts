import { setHidden } from './chats';
import { expect, test } from './fixtures';
import { bell, fakeList, inPanel, main, put, rows, withNumber } from './notifications';
import { publish } from './posts';
import { addComment, otherPerson } from './reactions';

const soon = { timeout: 5000 };

test('[017-AC6] [017-AC7] the number comes by itself, opening the section takes it away on every device', async ({ page, context, playwright }) => {
  const anna = await otherPerson(playwright);
  const post = await publish(page.request);
  await put(anna.request, `posts/${post.id}/like`);
  await page.goto('/search');
  await expect(bell(page)).toHaveAccessibleName(withNumber(1), soon);
  await addComment(anna.request, post.id, 'What a sea');
  await expect(bell(page)).toHaveAccessibleName(withNumber(2), soon);

  const device = await context.newPage();
  await device.goto('/reels');
  await expect(bell(device)).toHaveAccessibleName(withNumber(2), soon);

  await bell(page).click();
  await expect(inPanel(page)).toHaveCount(2);
  await expect(inPanel(page).getByText('New.', { exact: true })).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(bell(page)).toHaveAccessibleName('Notifications', soon);
  await expect(bell(device)).toHaveAccessibleName('Notifications', soon);

  // the next time only what came after that is new
  await put(anna.request, `posts/${post.id}/repost`);
  await expect(bell(device)).toHaveAccessibleName('Notifications', soon);
  await device.goto('/notifications');
  await expect(rows(device)).toHaveCount(3);
});

test('[017-AC7] only what came after the last look is marked as new', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const post = await publish(page.request);
  await put(anna.request, `posts/${post.id}/like`);
  const seen = page.waitForResponse('**/api/notifications/seen');
  await page.goto('/notifications');
  expect((await seen).status()).toBe(204);

  await page.goto('/search');
  await addComment(anna.request, post.id, 'What a sea');
  await page.goto('/notifications');
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first().getByText('New.', { exact: true })).toHaveCount(1);
  await expect(rows(page).last().getByText('New.', { exact: true })).toHaveCount(0);
});

test('[017-AC8] a new row comes by itself while the section is open, and is seen at once', async ({ page, account, playwright }) => {
  const anna = await otherPerson(playwright);
  await page.goto('/notifications');
  await expect(main(page).getByText('Likes, comments and new followers will appear here.')).toBeVisible();

  await put(anna.request, `profiles/${account!.username}/follow`);
  await expect(rows(page)).toHaveCount(1, soon);
  await expect(bell(page)).toHaveAccessibleName('Notifications', soon);

  // a hidden tab has not seen anything
  await setHidden(page, true);
  const post = await publish(page.request);
  await put(anna.request, `posts/${post.id}/like`);
  await page.waitForTimeout(4000);
  await expect(rows(page)).toHaveCount(1);
  await setHidden(page, false);
  await expect(rows(page)).toHaveCount(2, soon);
  await expect(rows(page).first()).toContainText('liked your post');
});

test('[017-AC9] a list that failed is not seen, the number stays', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const post = await publish(page.request);
  await put(anna.request, `posts/${post.id}/like`);
  const server = await fakeList(page, 1);
  server.fails = true;

  await page.goto('/notifications');
  await expect(main(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(bell(page)).toHaveAccessibleName(withNumber(1), soon);
  expect(server.seen).toEqual([]);

  server.fails = false;
  await main(page).getByRole('button', { name: 'Try again' }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect.poll(() => server.seen.length).toBeGreaterThan(0);
});

for (const width of [360, 900, 1400]) {
  // since 033 a point stands there, the number is only heard
  test(`[017-AC6] [033-AC4] the point fits into the menu at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.route('**/api/chats/news', (route) => route.fulfill({ json: { unread: 0, mark: 0, notifications: 100 } }));
    await page.goto('/search');
    await expect(bell(page).locator('[data-dot]')).toBeInViewport({ ratio: 1 });
    await expect(bell(page)).toHaveAccessibleName(withNumber('99+'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
