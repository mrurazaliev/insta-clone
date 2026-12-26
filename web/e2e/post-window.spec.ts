import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { onlyPostsOf, publish } from './posts';
import { addComment, comments, field, otherPerson } from './reactions';
import { menuItem } from './own-post';

const postWindow = (page: Page) => page.getByRole('dialog', { name: /^(Post|Публикация)$/ });
const gridPhoto = (page: Page, id: string) => page.locator(`main a[href="/p/${id}"]`);
const scrolled = (page: Page) => page.evaluate(() => window.scrollY);

// one's own profile with so many posts; the oldest one, at the bottom, is opened
async function openFromProfile(page: Page, username: string, total = 1) {
  const posts = [];
  for (let i = 0; i < total; i++) posts.push(await publish(page.request, { caption: `caption ${i}` }));
  await page.goto(`/${username}`);
  const { id } = posts[0]!;
  await gridPhoto(page, id).scrollIntoViewIfNeeded();
  const before = await scrolled(page);
  await gridPhoto(page, id).click();
  await expect(field(page)).toBeVisible();
  return { id, before };
}

test('[023-AC1] from the feed, Explore and a profile a post opens above the page and has its address', async ({ page, playwright, account }) => {
  const own = await publish(page.request);
  const other = await otherPerson(playwright);
  const foreign = await publish(other.request);
  await onlyPostsOf(page, account!.username);

  for (const [path, id] of [['/', own.id], ['/search', foreign.id], [`/${account!.username}`, own.id]] as const) {
    await page.goto(path);
    await gridPhoto(page, id).first().click();
    await expect(postWindow(page)).toBeVisible();
    await expect(page).toHaveURL(`/p/${id}`);
    await expect(field(page)).toBeVisible();
    // the page below is still there
    await expect(gridPhoto(page, id).first()).toBeAttached();
  }
});

const ways: [string, (page: Page) => Promise<unknown>][] = [
  ['«Back»', (page) => page.goBack()],
  ['Escape', (page) => page.keyboard.press('Escape')],
  ['the cross', (page) => postWindow(page).getByRole('button', { name: 'Close' }).click()],
  ['a click beside it', (page) => page.mouse.click(5, 300)],
];
for (const [name, close] of ways) {
  test(`[023-AC2] ${name} closes the window: address, scroll and focus are as before`, async ({ page, account }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    const { id, before } = await openFromProfile(page, account!.username, 8);
    expect(before).toBeGreaterThan(0);

    await close(page);

    await expect(postWindow(page)).toHaveCount(0);
    await expect(page).toHaveURL(`/${account!.username}`);
    await expect(gridPhoto(page, id)).toBeFocused();
    expect(await scrolled(page)).toBe(before);
  });
}

test('[023-AC3] reloaded, the window becomes a page', async ({ page, account }) => {
  const { id } = await openFromProfile(page, account!.username);
  await page.reload();
  await expect(page.getByRole('main').getByRole('textbox', { name: 'Add a comment' })).toBeVisible();
  await expect(postWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/p/${id}`);
});

test('[023-AC4] the name of the author and of a commenter leads to the profile, without the window', async ({ page, playwright, account }) => {
  const other = await otherPerson(playwright);
  const { id } = await openFromProfile(page, account!.username);
  await addComment(other.request, id, 'hello');
  await page.goBack();
  await gridPhoto(page, id).click();

  await comments(page).getByRole('link', { name: other.username }).click();
  await expect(page).toHaveURL(`/${other.username}`);
  await expect(postWindow(page)).toHaveCount(0);

  await page.goBack();
  await expect(postWindow(page)).toBeVisible();
  await postWindow(page).getByRole('article').getByRole('heading', { level: 2 }).first().getByRole('link').click();
  await expect(page).toHaveURL(`/${account!.username}`);
  await expect(postWindow(page)).toHaveCount(0);
});

test('[023-AC5] a post deleted in the window is gone from the page below', async ({ page, account }) => {
  const { id } = await openFromProfile(page, account!.username, 2);

  await page.getByRole('button', { name: 'Post options' }).click();
  await menuItem(page, 'Delete').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

  await expect(postWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/${account!.username}`);
  await expect(gridPhoto(page, id)).toHaveCount(0);
  await expect(page.locator('main a[href^="/p/"]')).toHaveCount(1);
});

test('[023-AC6] a post that was deleted meanwhile is said to be unavailable in the window', async ({ page, account }) => {
  const { id } = await publish(page.request);
  await page.goto(`/${account!.username}`);
  await expect(gridPhoto(page, id)).toBeVisible();
  expect((await page.request.delete(`${webUrl}/api/posts/${id}`)).status()).toBe(204);

  await gridPhoto(page, id).click();

  await expect(postWindow(page).getByText('Post unavailable')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(`/${account!.username}`);
});

test('[023-AC17] Escape and a click beside ask about unsent text', async ({ page, account }) => {
  await openFromProfile(page, account!.username);
  const question = page.getByRole('alertdialog', { name: /^Discard changes\?/ });
  await field(page).fill('not sent');

  for (const [name, close] of ways) {
    await close(page);
    await expect(question, name).toBeVisible();
    await question.getByRole('button', { name: 'Cancel' }).click();
    await expect(question).toHaveCount(0);
    // the window hears clicks again a moment after the question has gone, sooner than a person can press
    await page.waitForTimeout(100);
    await expect(field(page)).toHaveValue('not sent');
  }
  await page.keyboard.press('Escape');
  await question.getByRole('button', { name: 'Discard' }).click();
  await expect(postWindow(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/${account!.username}`);
});

test('[023-AC18] the focus stays in the window', async ({ page, account }) => {
  await openFromProfile(page, account!.username);
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    expect(await postWindow(page).evaluate((element) => element.contains(document.activeElement))).toBe(true);
  }
});

for (const theme of ['light', 'dark']) {
  test(`[023-AC8] [023-AC18] the window is readable and fits in both languages (${theme})`, async ({ page, account }) => {
    const { id } = await publish(page.request, { caption: 'the caption' });
    await addComment(page.request, id, 'hello');
    await prefer(page.request, { theme });

    for (const language of ['en', 'ru']) {
      await prefer(page.request, { locale: language });
      for (const width of [360, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${account!.username}`);
        await gridPhoto(page, id).click();
        await expect(postWindow(page).getByRole('listitem')).toBeVisible();
        const box = (await postWindow(page).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await expect(postWindow(page).getByRole('textbox')).toBeInViewport({ ratio: 1 });
        expect(await lowContrast(page), `${language} ${width}`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      }
    }
  });
}

test('[023-AC7] the button of the chats covers neither the field on the page of a post nor its window', async ({ page, account }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const { id } = await openFromProfile(page, account!.username);
  const chats = page.getByRole('button', { name: 'Messages', includeHidden: true });
  const publishButton = page.getByRole('button', { name: 'Post', exact: true }).last();
  // in the window it lies below: a click on its place closes the window
  const place = (await chats.boundingBox())!;
  await page.mouse.click(place.x + place.width - 10, place.y + place.height / 2);
  await expect(postWindow(page)).toHaveCount(0);
  await expect(chats).toBeVisible();

  await page.goto(`/p/${id}`);
  await expect(field(page)).toBeVisible();
  const [below, send] = [(await chats.boundingBox())!, (await publishButton.boundingBox())!];
  expect(send.y + send.height).toBeLessThanOrEqual(below.y);
});
