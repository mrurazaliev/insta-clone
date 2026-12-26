import { lowContrast } from './contrast';
import { expect, prefer, test, type Page } from './fixtures';
import { bell, inPanel as rows, panel, put } from './notifications';
import { another, follow, makePrivate } from './private';
import { publish } from './posts';
import { addComment, otherPerson } from './reactions';
import { publishStory } from './stories';

test('[017-AC14] from the menu it is a panel at the left, the page below stays', async ({ page, account, playwright }) => {
  const anna = await otherPerson(playwright);
  await put(anna.request, `profiles/${account!.username}/follow`);
  for (const [width, left, wide] of [[360, 0, 360], [768, 72, 400], [1280, 72, 400], [1920, 72, 400]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/search');
    await bell(page).click();
    await expect(rows(page)).toHaveCount(1);
    await expect(page).toHaveURL('/notifications');
    expect(await panel(page).boundingBox(), `${width}px`).toEqual({ x: left, y: 0, width: wide, height: 800 });
    await expect(page.locator('main')).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

const ways: [string, (page: Page) => Promise<unknown>][] = [
  ['the cross', (page) => panel(page).getByRole('button', { name: 'Close' }).click()],
  ['Escape', (page) => page.keyboard.press('Escape')],
  ['«Back»', (page) => page.goBack()],
  ['the bell pressed again', (page) => bell(page).click()],
  ['a click beside it', (page) => page.mouse.click(1270, 5)],
];
for (const [name, close] of ways) {
  test(`[017-AC14] ${name} closes the panel: the page and the focus are as before`, async ({ page }) => {
    await page.goto('/search');
    await bell(page).click();
    await expect(panel(page).getByText('Likes, comments and new followers will appear here.')).toBeVisible();
    await close(page);
    await expect(panel(page)).toHaveCount(0);
    await expect(page).toHaveURL('/search');
    await expect(bell(page)).toBeFocused();
  });
}

test('[017-AC14] on the page of the section the bell does not load the site again', async ({ page }) => {
  await page.goto('/notifications');
  await page.evaluate(() => document.body.setAttribute('data-kept', ''));
  await bell(page).click();
  await page.waitForTimeout(1000);
  await expect(page.locator('body[data-kept]')).toHaveCount(1);
  await expect(page).toHaveURL('/notifications');
});

test('[017-AC14] the menu beside the panel works: a link leaves it, «More» opens above it', async ({ page }) => {
  await page.goto('/search');
  await bell(page).click();
  await expect(panel(page)).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(panel(page)).toBeVisible();

  await page.getByRole('link', { name: 'Reels', exact: true }).click();
  await expect(page).toHaveURL('/reels');
  await expect(panel(page)).toHaveCount(0);
  await page.goBack();
  await expect(panel(page)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/search');
  await expect(panel(page)).toHaveCount(0);
});

test('[017-AC10] [017-AC14] a row opens above the page, «Back» returns to the panel', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const post = await publish(page.request);
  const story = await publishStory(page.request);
  await addComment(anna.request, post.id, 'What a sea');
  await put(anna.request, `stories/${story.id}/view`);
  await put(anna.request, `stories/${story.id}/like`);
  await page.goto('/search');
  await bell(page).click();

  await rows(page).getByRole('link', { name: 'commented:' }).click();
  await expect(page).toHaveURL(`/p/${post.id}`);
  await expect(page.getByRole('dialog', { name: 'Post', exact: true })).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await page.goBack();
  await expect(rows(page)).toHaveCount(2);

  const photo = page.getByRole('img', { name: /^Photo by/ });
  await rows(page).getByRole('button', { name: 'liked your Story' }).click();
  await expect(photo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(photo).toHaveCount(0);
  await expect(rows(page)).toHaveCount(2);

  await rows(page).first().getByRole('link', { name: anna.username }).click();
  await expect(page).toHaveURL(`/${anna.username}`);
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { name: anna.username })).toBeVisible();
});

test('[017-AC7] [017-AC8] in the panel new rows come by themselves and are seen', async ({ page, account, playwright }) => {
  const anna = await otherPerson(playwright);
  await page.goto('/search');
  await bell(page).click();
  await expect(panel(page)).toBeVisible();
  await put(anna.request, `profiles/${account!.username}/follow`);
  await expect(rows(page)).toHaveCount(1, { timeout: 5000 });
  await page.keyboard.press('Escape');
  await expect(bell(page)).toHaveAccessibleName('Notifications', { timeout: 5000 });
});

test('[017-AC14] requests to follow stand at the top of the panel, the notifications under them', async ({ page, account, browser, playwright }) => {
  const anna = await otherPerson(playwright);
  await put(anna.request, `profiles/${account!.username}/follow`);
  await makePrivate(page);
  const boris = await another(browser);
  await follow(boris.page, account!.username);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/search');
  await bell(page).click();

  await expect(panel(page).getByRole('heading', { name: 'Follow requests 1' })).toBeVisible();
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText(boris.username);
  await expect(rows(page).last()).toContainText(`${anna.username} follows you now`);
  // the filters above them scroll sideways (034)
  expect(await panel(page).evaluate((one) => [...one.querySelectorAll('li *, h2')].every((child) => child.getBoundingClientRect().right <= 360))).toBe(true);

  // the approved one is a notification then
  await rows(page).first().getByRole('button', { name: 'Approve' }).click();
  await expect(panel(page).getByRole('heading', { name: /^Follow requests/ })).toHaveCount(0);
  await expect(rows(page)).toHaveCount(2, { timeout: 5000 });
  await expect(rows(page).first()).toContainText(`${boris.username} follows you now`);
});

test('[017-AC13] the panel is readable in both themes', async ({ page, playwright }) => {
  const anna = await otherPerson(playwright);
  const post = await publish(page.request);
  await addComment(anna.request, post.id, 'What a sea');
  for (const theme of ['light', 'dark']) {
    await prefer(page.request, { theme, locale: 'ru' });
    await page.goto('/search');
    await page.getByRole('link', { name: /^Уведомления/ }).click();
    await expect(rows(page)).toHaveCount(1);
    expect(await lowContrast(page), theme).toEqual([]);
  }
});
