import { fakeExplore, loadError, main, onlyExploreOf, photos, tryAgain } from './discovery';
import { createAccount, expect, test, webUrl } from './fixtures';
import { png } from './pictures';
import { publish } from './posts';

test('[007-AC8] [007-AC11] posts of a person I do not follow, the newest first, and a photo opens its post', async ({ page, request }) => {
  const { username } = await createAccount(request);
  const older = await publish(request);
  const newer = await publish(request, { photos: [png(300, 300), png(300, 300)] });
  await onlyExploreOf(page, username);

  await page.goto('/explore');

  await expect(photos(page)).toHaveCount(2);
  await expect(photos(page).first()).toHaveAttribute('href', `/p/${newer.id}`);
  await expect(photos(page).last()).toHaveAttribute('href', `/p/${older.id}`);
  const photo = main(page).getByRole('img', { name: `Photo 1 of 2 by ${username}` });
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  await photo.click();
  await expect(page).toHaveURL(`/p/${newer.id}`);
});

test('[007-AC8] my own post is not in Explore', async ({ page, account }) => {
  const { id } = await publish(page.request);

  let after = '';
  for (let part = 0; part < 5; part++) {
    const { posts, next } = await (await page.request.get(`${webUrl}/api/explore${after}`)).json();
    expect(posts.map((post: { id: string }) => post.id)).not.toContain(id);
    expect(posts.map((post: { author: string }) => post.author)).not.toContain(account!.username);
    if (!next) break;
    after = `?after=${encodeURIComponent(next)}`;
  }
});

test('[007-AC9] after following the author the posts leave Explore, after unfollowing they are back', async ({ page, request }) => {
  const { username } = await createAccount(request);
  await publish(request);
  await onlyExploreOf(page, username);
  const explore = page.getByRole('navigation').getByRole('link', { name: 'Explore' });
  await page.goto('/explore');
  await expect(photos(page)).toHaveCount(1);

  for (const [button, after, count] of [['Follow', 'Unfollow', 0], ['Unfollow', 'Follow', 1]] as const) {
    await page.goto(`/${username}`);
    await main(page).getByRole('button', { name: button, exact: true }).click();
    await expect(main(page).getByRole('button', { name: after, exact: true })).toBeVisible();
    await explore.click();
    await expect(page).toHaveURL('/explore');
    await expect(photos(page)).toHaveCount(count);
  }
});

test('[007-AC10] the next parts load by themselves, each once', async ({ page }) => {
  const server = await fakeExplore(page, 30);
  await page.goto('/explore');
  await expect(photos(page)).toHaveCount(12);

  await photos(page).last().scrollIntoViewIfNeeded();
  await expect(photos(page)).toHaveCount(24);
  await photos(page).last().scrollIntoViewIfNeeded();
  await expect(photos(page)).toHaveCount(30);

  expect(server.asked).toEqual(['', '12', '24']);
  const links = await photos(page).evaluateAll((all) => all.map((link) => link.getAttribute('href')));
  expect(links).toEqual(Array.from({ length: 30 }, (_, i) => `/p/post-${i + 1}`));
});

test('[007-AC12] without posts the text of the section and its button are shown', async ({ page }) => {
  await fakeExplore(page, 0);
  await page.goto('/explore');

  await expect(main(page).getByText('New posts from public accounts will appear here. Meanwhile, watch short videos.')).toBeVisible();
  await main(page).getByRole('link', { name: 'Open Reels' }).click();
  await expect(page).toHaveURL('/reels');
});

test('[007-AC12] a part that failed says so, the photos stay, and «Try again» loads it', async ({ page }) => {
  const server = await fakeExplore(page, 14);
  await page.goto('/explore');
  await expect(photos(page)).toHaveCount(12);

  server.fails = true;
  await photos(page).last().scrollIntoViewIfNeeded();
  await expect(main(page).getByText(loadError)).toBeVisible();
  await expect(photos(page)).toHaveCount(12);

  server.fails = false;
  await tryAgain(page);
  await expect(photos(page)).toHaveCount(14);
  await expect(main(page).getByText(loadError)).toBeHidden();
});

test('[007-AC12] when nothing has loaded, the error is alone and «Try again» helps', async ({ page }) => {
  const server = await fakeExplore(page, 3);
  server.fails = true;
  await page.goto('/explore');
  await expect(main(page).getByText(loadError)).toBeVisible();

  server.fails = false;
  await tryAgain(page);
  await expect(photos(page)).toHaveCount(3);
});
