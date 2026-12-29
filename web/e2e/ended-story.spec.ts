import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { addComment, comments, commentsPanel, field, loadError, send, viewersPanel } from './panels';
import { main } from './reactions';
import { endStory, likeStory, newAuthor, publishStory } from './stories';

// the window with the Story: in the archive and in Highlights
const story = (page: Page) => page.getByRole('dialog', { name: /^(Archived Story|Highlights)$/ });
const inStory = (page: Page, name: string | RegExp) => story(page).getByRole('button', { name, exact: true });
const viewers = (page: Page) => viewersPanel(page).getByRole('listitem');

async function makeFolder(request: APIRequestContext, stories: string[]) {
  const res = await request.post(`${webUrl}/api/highlights`, { data: { name: 'Trip', stories } });
  if (res.status() !== 201) throw new Error(`a Highlight was answered ${res.status()}`);
  return ((await res.json()) as { id: string }).id;
}

async function openInFolder(page: Page, folder: string) {
  await page.goto(`/highlights/${folder}`);
  await main(page).getByRole('button', { name: 'Photo', exact: true }).first().click();
  await expect(story(page).getByRole('img')).toBeVisible();
}

async function openInArchive(page: Page) {
  await page.goto('/archive');
  await main(page).getByRole('button', { name: 'Photo', exact: true }).first().click();
  await expect(story(page).getByRole('img')).toBeVisible();
}

// my Story that one person has liked and commented, another has only seen, and whose 24 hours are over
async function endedStory(page: Page, playwright: PlaywrightWorkerArgs['playwright']) {
  const { id } = await publishStory(page.request);
  const [liking, watching] = [await newAuthor(playwright, []), await newAuthor(playwright, [])];
  await likeStory(liking.request, id);
  await addComment(liking.request, id, 'what a day');
  expect((await watching.request.put(`${webUrl}/api/stories/${id}/view`)).ok()).toBe(true);
  await endStory(page.request, id);
  return { id, liking: liking.username, watching: watching.username };
}

test('[016-AC33] after 24 hours a viewer reads the saved comments in Highlights and can add nothing', async ({ page, account, playwright }) => {
  const author = await newAuthor(playwright);
  const id = author.stories[0]!.id;
  await likeStory(page.request, id);
  await addComment(page.request, id, 'mine');
  await addComment(author.request, id, 'in two\nlines');
  const folder = await makeFolder(author.request, [id]);
  await endStory(page.request, id);
  await openInFolder(page, folder);

  await expect(inStory(page, 'Like')).toHaveCount(0);
  await expect(inStory(page, /^Seen by/)).toHaveCount(0);
  await inStory(page, 'Comments: 2').click();

  await expect(comments(page)).toHaveCount(2);
  await expect(comments(page).first()).toContainText(author.username);
  await expect(comments(page).first().getByText('in two\nlines')).toBeVisible();
  await expect(comments(page).last()).toContainText(account!.username);
  await expect(field(page)).toHaveCount(0);
  await expect(send(page)).toHaveCount(0);
  // the server refuses it for an ended Story, for one's own comment too
  await expect(commentsPanel(page).getByRole('button', { name: 'Delete comment' })).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(commentsPanel(page)).toHaveCount(0);
  await expect(story(page)).toBeVisible();
});

test('[016-AC33] the Story stands still under its comments, and the arrows do not turn it over', async ({ page }) => {
  const [first, second] = [await publishStory(page.request), await publishStory(page.request)];
  await addComment(page.request, first.id, 'on the first');
  await openInFolder(page, await makeFolder(page.request, [first.id, second.id]));

  await inStory(page, 'Comments: 1').click();
  await page.keyboard.press('ArrowRight');
  // longer than a photo is shown
  await page.waitForTimeout(6_000);

  await expect(comments(page)).toHaveText([/on the first/]);
  await page.keyboard.press('Escape');
  await expect(inStory(page, 'Comments: 1')).toBeVisible();
});

for (const place of ['the archive', 'Highlights'] as const) {
  test(`[016-AC34] the author sees who has seen and liked an ended Story in ${place}, and its comments`, async ({ page, playwright }) => {
    const { id, liking, watching } = await endedStory(page, playwright);
    if (place === 'the archive') await openInArchive(page);
    else await openInFolder(page, await makeFolder(page.request, [id]));

    await inStory(page, 'Seen by 2').click();
    await expect(viewers(page)).toHaveCount(2);
    await expect(viewersPanel(page).getByText('Likes: 1',{ exact: true })).toBeVisible();
    await expect(viewers(page).filter({ hasText: liking }).getByRole('img', { name: 'Like' })).toBeVisible();
    await expect(viewers(page).filter({ hasText: watching }).getByRole('img', { name: 'Like' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(viewersPanel(page)).toHaveCount(0);

    await inStory(page, 'Comments: 1').click();
    await expect(comments(page)).toHaveText([/what a day/]);
    await expect(field(page)).toHaveCount(0);
  });
}

test('[016-AC34] a list that did not load says so and is asked for again', async ({ page, playwright }) => {
  await endedStory(page, playwright);
  await openInArchive(page);
  await page.route('**/api/stories/*/viewers*', (route) => route.fulfill({ status: 500, json: { code: 'server_error' } }));
  await inStory(page, 'Seen by 2').click();
  await expect(viewersPanel(page).getByText(loadError)).toBeVisible();

  await page.unroute('**/api/stories/*/viewers*');
  await viewersPanel(page).getByRole('button', { name: 'Try again' }).click();
  await expect(viewers(page)).toHaveCount(2);
});

for (const theme of ['light', 'dark'] as const) {
  test(`[016-AC33] [016-AC34] both views and their lists on a phone and wider (${theme})`, async ({ page, playwright }, info) => {
    const { id } = await endedStory(page, playwright);
    const folder = await makeFolder(page.request, [id]);
    await prefer(page.request, { theme });

    for (const [place, open] of [['archive', () => openInArchive(page)], ['highlights', () => openInFolder(page, folder)]] as const) {
      for (const width of [360, 1280]) {
        await page.setViewportSize({ width, height: 740 });
        await open();
        const buttons = story(page).getByRole('button');
        for (const button of await buttons.all()) {
          const box = (await button.boundingBox())!;
          expect(box.x, `${place} ${width}`).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width, `${place} ${width}`).toBeLessThanOrEqual(width);
          if (width === 360) expect(box.height, `${place}: ${await button.textContent()}`).toBeGreaterThanOrEqual(44);
        }
        await inStory(page, 'Comments: 1').scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath(`${place}-${width}-${theme}.png`) });
        for (const list of ['Seen by 2', 'Comments: 1']) {
          await inStory(page, list).click();
          await expect(page.getByRole('dialog', { name: list }).getByRole('listitem').first()).toBeVisible();
          expect(await lowContrast(page), `${place} ${width} ${list}`).toEqual([]);
          await page.screenshot({ path: info.outputPath(`${place}-${width}-${theme}-${list.split(' ')[0]!.replace(':', '')}.png`), animations: 'disabled' });
          await page.keyboard.press('Escape');
        }
      }
    }
  });
}
