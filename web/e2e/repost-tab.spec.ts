import { loadError, photos, tryAgain } from './discovery';
import { expect, prefer, test, webUrl } from './fixtures';
import { publish } from './posts';
import { main, otherPerson } from './reactions';
import { fakeReposts, makeRepost, repost, tab, undo } from './reposts';
import { menuItem } from './own-post';

test('[014-AC9] the tab shows reposts, the newest first; «Back» from a publication returns to it', async ({ page, playwright }) => {
  const author = await otherPerson(playwright);
  const person = await otherPerson(playwright);
  const first = await publish(author.request);
  const second = await publish(author.request);
  await publish(person.request);
  await makeRepost(person.request, second.id);
  await makeRepost(person.request, first.id);

  await page.goto(`/${person.username}`);
  await expect(photos(page)).toHaveCount(1);
  await expect(page.getByRole('main').getByRole('link', { name: 'Posts', exact: true })).toHaveAttribute('aria-current', 'page');
  await tab(page).click();
  await expect(page).toHaveURL(`/${person.username}/reposts`);
  await expect(tab(page)).toHaveAttribute('aria-current', 'page');
  await expect(photos(page)).toHaveCount(2);
  await expect(photos(page).first()).toHaveAttribute('href', `/p/${first.id}`);
  await expect(photos(page).last()).toHaveAttribute('href', `/p/${second.id}`);
  await expect(photos(page).first().getByRole('img')).toHaveAccessibleName(`Photo 1 of 1 by ${author.username}`);

  await photos(page).first().click();
  await expect(page).toHaveURL(`/p/${first.id}`);
  await page.goBack();
  await expect(page).toHaveURL(`/${person.username}/reposts`);
  await expect(photos(page)).toHaveCount(2);

  await page.getByRole('main').getByRole('link', { name: 'Posts', exact: true }).click();
  await expect(page).toHaveURL(`/${person.username}`);
  await expect(photos(page)).toHaveCount(1);
});

test('[014-AC9] a repost taken back above my tab leaves it', async ({ page, account, playwright }) => {
  const { id } = await publish((await otherPerson(playwright)).request);
  await makeRepost(page.request, id);
  await page.goto('/profile');
  await tab(page).click();
  await expect(page).toHaveURL(`/${account!.username}/reposts`);

  await photos(page).first().click();
  await undo(page).click();
  await expect(repost(page)).toBeVisible();
  await page.goBack();

  await expect(page).toHaveURL(`/${account!.username}/reposts`);
  await expect(main(page).getByText('No reposts yet', { exact: true })).toBeVisible();
});

test("[014-AC12] my publication deleted above somebody's tab leaves it", async ({ page, playwright }) => {
  const person = await otherPerson(playwright);
  const { id } = await publish(page.request);
  await makeRepost(person.request, id);
  await page.goto(`/${person.username}/reposts`);

  await photos(page).first().click();
  await main(page).getByRole('button', { name: 'Post options' }).click();
  await menuItem(page, 'Delete').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

  await expect(page).toHaveURL(`/${person.username}/reposts`);
  await expect(main(page).getByText('No reposts yet', { exact: true })).toBeVisible();
});

test('[014-AC10] the next parts load by themselves, each once', async ({ page, account }) => {
  const server = await fakeReposts(page, 30);
  await page.goto(`/${account!.username}/reposts`);
  await expect(photos(page)).toHaveCount(12);

  await photos(page).last().scrollIntoViewIfNeeded();
  await expect(photos(page)).toHaveCount(24);
  await photos(page).last().scrollIntoViewIfNeeded();
  await expect(photos(page)).toHaveCount(30);

  expect(server.asked).toEqual(['', '12', '24']);
  const links = await photos(page).evaluateAll((all) => all.map((link) => link.getAttribute('href')));
  expect(links).toEqual(Array.from({ length: 30 }, (_, i) => `/p/post-${i + 1}`));
});

test('[014-AC11] without reposts it says so in both languages; a person who does not exist is not found', async ({ page, account }) => {
  for (const [locale, text] of [['en', 'No reposts yet'], ['ru', 'Репостов пока нет']] as const) {
    await prefer(page.request, { locale });
    await page.goto(`/${account!.username}/reposts`);
    await expect(main(page).getByText(text, { exact: true })).toBeVisible();
  }
  await prefer(page.request, { locale: 'en' });
  await page.goto('/nobody.is.here/reposts');
  await expect(main(page).getByText('No reposts yet')).toHaveCount(0);
  await expect(main(page).getByRole('link', { name: 'Home' })).toBeVisible();
});

test('[014-AC11] a part that failed says so, what is shown stays, and «Try again» loads it', async ({ page, account }) => {
  const server = await fakeReposts(page, 14);
  server.fails = true;
  await page.goto(`/${account!.username}/reposts`);
  await expect(main(page).getByText(loadError)).toBeVisible();
  server.fails = false;
  await tryAgain(page);
  await expect(photos(page)).toHaveCount(12);

  server.fails = true;
  await photos(page).last().scrollIntoViewIfNeeded();
  await expect(main(page).getByText(loadError)).toBeVisible();
  await expect(photos(page)).toHaveCount(12);
  server.fails = false;
  await tryAgain(page);
  await expect(photos(page)).toHaveCount(14);
});

test('[014-AC14] a guest is asked to log in', async ({ page, context, account }) => {
  await context.clearCookies();
  await page.goto(`/${account!.username}/reposts`);
  await expect(page).toHaveURL(`${webUrl}/login?next=${encodeURIComponent(`/${account!.username}/reposts`)}`);
});
