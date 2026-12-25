import type { Locator } from '@playwright/test';
import { expect, test, type Page } from './fixtures';
import { publish } from './posts';
import { addComment, comments, commentsButton, fakeComments, field, like, main, otherPerson, savedComments, section } from './reactions';

const post = (page: Page) => main(page).getByRole('article');
const photo = (page: Page) => post(page).getByRole('img', { name: /^Photo 1 of/ });
const author = (page: Page) => post(page).getByRole('heading', { level: 2 }).first();
const date = (page: Page) => post(page).locator(`a[href^="/p/"] time`);
const box = async (locator: Locator) => (await locator.boundingBox())!;
const bottom = ({ y, height }: { y: number; height: number }) => y + height;
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const shape of ['square', 'portrait', 'landscape'] as const) {
  test(`[023-AC3] [023-AC7] from 768 px a ${shape} photo is whole on the left, and only the comments scroll`, async ({ page }) => {
    const { id } = await publish(page.request, { shape, caption: 'the caption' });
    await fakeComments(page, 20);

    for (const width of [768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/p/${id}`);
      await expect(comments(page)).toHaveCount(20);
      const [picture, name, caption, heart, time, input] = await Promise.all(
        [photo(page), author(page), post(page).getByText('the caption'), like(page), date(page), field(page)].map(box),
      );
      const ratio = { square: 1, portrait: 0.8, landscape: 1.91 }[shape];

      expect(picture!.width / picture!.height).toBeCloseTo(ratio, 1);
      for (const part of [name, caption, heart, time, input]) expect(part!.x).toBeGreaterThanOrEqual(picture!.x + picture!.width);
      const tops = [name, caption, heart, time, input].map((part) => part!.y);
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
      expect(picture!.y).toBeGreaterThanOrEqual(0);
      for (const part of [picture, input]) expect(bottom(part!)).toBeLessThanOrEqual(800);

      await comments(page).last().scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect(await box(field(page))).toEqual(input);
      expect(await box(author(page))).toEqual(name);
      expect(await sideways(page)).toBeLessThanOrEqual(0);
    }
  });
}

test('[023-AC8] on a phone everything is in one column and the field is always in sight', async ({ page }) => {
  const { id } = await publish(page.request, { caption: 'the caption' });
  await fakeComments(page, 20);

  for (const width of [360, 767]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(`/p/${id}`);
    await expect(comments(page)).toHaveCount(20);
    const tops = (await Promise.all([author(page), photo(page), like(page), post(page).getByText('the caption'), comments(page).first()].map(box))).map(({ y }) => y);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));

    await expect(field(page)).toBeInViewport({ ratio: 1 });
    // it does not lie under the menu
    const menu = await box(page.getByRole('navigation'));
    expect(bottom(await box(field(page)))).toBeLessThanOrEqual(menu.y);
    await comments(page).last().scrollIntoViewIfNeeded();
    await expect(field(page)).toBeInViewport({ ratio: 1 });
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  }
});

test("[023-AC10] the author can be followed beside the name, but not on one's own post", async ({ page, playwright }) => {
  const other = await otherPerson(playwright);
  const foreign = await publish(other.request);
  const own = await publish(page.request);

  await page.goto(`/p/${foreign.id}`);
  await post(page).getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(post(page).getByRole('button', { name: 'Unfollow', exact: true })).toBeVisible();
  await page.goto(`/${other.username}`);
  await expect(main(page).getByRole('button', { name: 'Unfollow', exact: true })).toBeVisible();
  await page.goto(`/p/${foreign.id}`);
  await post(page).getByRole('button', { name: 'Unfollow', exact: true }).click();
  await expect(post(page).getByRole('button', { name: 'Follow', exact: true })).toBeVisible();

  await page.goto(`/p/${own.id}`);
  await expect(field(page)).toBeVisible();
  await expect(post(page).getByRole('button', { name: /^(Follow|Unfollow)$/ })).toHaveCount(0);
});

test('[023-AC11] the button of the comments leads to the field', async ({ page }) => {
  const { id } = await publish(page.request);
  await addComment(page.request, id, 'hello');
  await page.goto(`/p/${id}`);

  await commentsButton(page, 1).click();

  await expect(field(page)).toBeFocused();
});

test('[023-AC17] unsent text is asked about before the post is left', async ({ page, account }) => {
  const { id } = await publish(page.request);
  await page.goto('/reels');
  await page.goto(`/p/${id}`);
  const question = page.getByRole('alertdialog', { name: /^Discard changes\?/ });
  await field(page).fill('not sent');

  await author(page).getByRole('link').click();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(field(page)).toHaveValue('not sent');
  await expect(page).toHaveURL(`/p/${id}`);

  await page.goBack();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(field(page)).toHaveValue('not sent');

  await author(page).getByRole('link').click();
  await question.getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL(`/${account!.username}`);
  expect(await savedComments(page.request, id)).toEqual([]);

  // nothing to lose, nothing to ask
  await page.goto(`/p/${id}`);
  await expect(section(page)).toBeVisible();
  await author(page).getByRole('link').click();
  await expect(page).toHaveURL(`/${account!.username}`);
});
