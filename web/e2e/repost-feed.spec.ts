import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl } from './fixtures';
import { fakeFeed, madeUpPost, publish } from './posts';
import { otherPerson } from './reactions';
import { makeRepost } from './reposts';

test('[014-AC5] a repost stands in the feed with the name of who made it, which opens the profile', async ({ page, playwright }) => {
  const author = await otherPerson(playwright);
  const person = await otherPerson(playwright);
  const older = await publish(author.request, { caption: 'an old one' });
  await publish(person.request, { caption: 'of the person' });
  await page.request.put(`${webUrl}/api/profiles/${person.username}/follow`);
  await makeRepost(person.request, older.id);
  await page.goto('/');

  const first = page.getByRole('main').getByRole('article').first();
  await expect(first).toContainText('an old one');
  await expect(first).toContainText(`Reposted by ${person.username}`);
  await expect(first.getByRole('heading').getByRole('link', { name: author.username })).toBeVisible();
  await expect(page.getByRole('main').getByRole('article').nth(1)).not.toContainText('Reposted by');

  await first.getByRole('link', { name: person.username, exact: true }).click();
  await expect(page).toHaveURL(`/${person.username}`);
});

test('[014-AC6] many reposts are one publication, with the number of the others', async ({ page, playwright }) => {
  const people = [await otherPerson(playwright), await otherPerson(playwright)];
  const { id } = await publish((await otherPerson(playwright)).request, { caption: 'liked by many' });
  for (const { request, username } of people) {
    await page.request.put(`${webUrl}/api/profiles/${username}/follow`);
    await makeRepost(request, id);
  }
  await page.goto('/');

  const card = page.getByRole('main').getByRole('article').filter({ hasText: 'liked by many' });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(`Reposted by ${people[1]!.username} and 1 more`);
});

for (const [language, t] of Object.entries({ en, ru })) {
  test(`[014-AC16] in ${language} the line above a repost is readable in both themes and fits from 360 to 1920 px`, async ({ page }) => {
    await fakeFeed(page, [madeUpPost(1, { author: 'a'.repeat(30), repostedBy: { username: 'w'.repeat(30), others: 1234 } })]);
    await prefer(page.request, { locale: language });
    for (const theme of ['light', 'dark']) {
      await prefer(page.request, { theme });
      await page.goto('/');
      const card = page.getByRole('main').getByRole('article').first();
      await expect(card).toContainText(t['repost.by']);
      await expect(card).toContainText(t['repost.others'].replace('{n}', '1234'));
      for (const width of [360, 414, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(extra, `${theme} ${width}px`).toBeLessThanOrEqual(0);
        const [line, box] = [await card.getByText(t['repost.by']).boundingBox(), await card.boundingBox()];
        expect(line!.x + line!.width).toBeLessThanOrEqual(box!.x + box!.width);
      }
      expect(await lowContrast(page), theme).toEqual([]);
    }
  });
}
