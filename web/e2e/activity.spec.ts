import { photos } from './discovery';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { addComment, otherPerson } from './reactions';
import { publish } from './posts';
import { publishReel } from './reels';

const main = (page: Page) => page.getByRole('main');
const tab = (page: Page, name: string) => main(page).getByRole('button', { name, exact: true });

test('[040-AC7] likes and comments stand in two tabs, the newest first, and a press opens the publication', async ({ page, playwright }) => {
  const author = await otherPerson(playwright);
  const first = await publish(author.request);
  const second = await publishReel(author.request);
  const third = await publish(author.request);
  await page.request.put(`${webUrl}/api/posts/${first.id}/like`);
  await page.request.put(`${webUrl}/api/posts/${second.id}/like`);
  await addComment(page.request, third.id, 'older');
  await addComment(page.request, first.id, 'newer');

  await page.goto('/settings/activity');
  await expect(main(page).getByRole('heading', { name: 'Your activity' })).toBeVisible();
  await expect(tab(page, 'Likes')).toHaveAttribute('aria-current', 'page');
  await expect(photos(page)).toHaveCount(2);
  await expect(photos(page).first()).toHaveAttribute('href', `/p/${second.id}`);
  await photos(page).first().click();
  await expect(page).toHaveURL(`/p/${second.id}`);
  await page.goBack();

  await tab(page, 'Comments').click();
  await expect(tab(page, 'Comments')).toHaveAttribute('aria-current', 'page');
  const rows = main(page).getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('newer');
  await expect(rows.first().locator('time')).toBeVisible();
  await expect(rows.first().getByRole('img')).toBeVisible();
  await rows.first().getByRole('link').click();
  await expect(page).toHaveURL(`/p/${first.id}`);
});

test('[040-AC7] empty tabs say so, in both languages', async ({ page }) => {
  for (const [locale, likes, comments, likesTab, commentsTab] of [
    ['en', 'You have not liked anything yet', 'You have not commented on anything yet', 'Likes', 'Comments'],
    ['ru', 'Вы пока ничего не лайкнули', 'Вы пока ничего не комментировали', 'Лайки', 'Комментарии'],
  ] as const) {
    await prefer(page.request, { locale });
    await page.goto('/settings/activity');
    await expect(main(page).getByText(likes, { exact: true })).toBeVisible();
    await main(page).getByRole('button', { name: commentsTab, exact: true }).click();
    await expect(main(page).getByText(comments, { exact: true })).toBeVisible();
    await expect(main(page).getByRole('button', { name: likesTab, exact: true })).toBeVisible();
  }
});
