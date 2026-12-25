import type { APIRequestContext, Route } from '@playwright/test';
import { colourAt } from './colours';
import { expect, filesUrl, password, test, visitorAddress, webUrl, type Page } from './fixtures';
import { blue, green } from './pictures';
import { authorNames, bars, expectOpen, fakeStories, inViewer, newAuthor, openFromRow, openPhoto, own, savedStories, viewer } from './stories';

const unavailable = 'Story unavailable';
const failed = "Couldn't load the story";

const seen = (page: Page) => expect(viewer(page).locator('[data-state="ready"]').filter({ visible: true })).toHaveCount(1);

// how many have seen each Story, as its author is told
const views = async (request: APIRequestContext, author: string) =>
  ((await savedStories(request, author)) as { views?: number }[]).map((story) => story.views);

// The storage refuses these files, as it does when a link has expired. The test can change the list.
async function refuseFiles(page: Page, ids: string[]) {
  const refused = new Set(ids);
  await page.route(`${filesUrl}/**`, (route) => {
    const id = new URL(route.request().url()).pathname.replace('/files/', '');
    return refused.has(id) ? route.fulfill({ status: 403, body: '' }) : route.fallback();
  });
  return refused;
}

test('[010-AC65] the view counts when the photo is seen, not before, and once', async ({ page, playwright }) => {
  const { request, username } = await newAuthor(playwright);
  const held: Route[] = [];
  await page.route(`${filesUrl}/**`, (route) => void held.push(route));
  await page.goto(`/stories/${username}`);
  await expect.poll(() => held.length).toBe(1);
  await page.waitForTimeout(500);
  expect(await views(request, username)).toEqual([0]);

  await held[0]!.continue();

  await seen(page);
  await expect.poll(() => views(request, username)).toEqual([1]);
  // shown again from the beginning
  await inViewer(page, 'Previous').click();
  await page.waitForTimeout(500);
  expect(await views(request, username)).toEqual([1]);
});

test('[010-AC65] the next Story, which only loads, and one\'s own are not reported', async ({ page, account }) => {
  const server = await fakeStories(page, { [account!.username]: 1, boris: 2 }, account!.username);
  await page.goto('/');
  await own(page).click();
  await expectOpen(page, `${account!.username}-1`);
  await seen(page);
  await page.waitForTimeout(300);
  expect(server.views).toEqual([]);

  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-1');
  await expect.poll(() => server.files).toContain('boris-2');
  await page.waitForTimeout(300);
  expect(server.views).toEqual(['boris-1']);
});

test('[010-AC3] after closing, watched authors leave the row, the others keep their order', async ({ page }) => {
  const { row } = await fakeStories(page, { anna: 1, boris: 1, vera: 2, gleb: 1 });
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  await seen(page);
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'vera-1');
  await seen(page);

  await page.keyboard.press('Escape');

  await expect(viewer(page)).toHaveCount(0);
  await expect.poll(() => authorNames(page)).toEqual(['anna', 'vera', 'gleb']);
  expect(row.asked).toEqual(['']);
  // its circle is gone, so the focus goes to the content of the page
  await expect(page.getByRole('main')).toBeFocused();
});

test('[010-AC67] a watched Story is gone after closing, on another device too, but not for the others', async ({ page, browser, account, playwright }) => {
  const { request, username } = await newAuthor(playwright, [[blue], [green]]);
  const link = `/stories/${username}`;
  await page.goto(link);
  await expect.poll(() => colourAt(openPhoto(page), 0.5, 0.5)).toBe('blue');
  await expect.poll(() => views(request, username)).toEqual([1, 0]);

  // the page is loaded again before the second one was seen
  await page.reload();
  await expect.poll(() => colourAt(openPhoto(page), 0.5, 0.5)).toBe('green');
  expect(await bars(page)).toHaveLength(1);
  await expect.poll(() => views(request, username)).toEqual([1, 1]);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');

  const device = await browser.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
  const login = await device.request.post(`${webUrl}/api/auth/login`, { data: { login: account!.username, password } });
  expect(login.status()).toBe(200);
  const other = await device.newPage();
  for (const tab of [page, other]) {
    await tab.goto(link);
    await expect(viewer(tab).getByText(unavailable)).toBeVisible();
  }

  // its author still has both, and so has somebody else
  expect(await savedStories(request, username)).toHaveLength(2);
  const stranger = await newAuthor(playwright);
  expect(await savedStories(stranger.request, username)).toHaveLength(2);
  await device.close();
});

test('[010-AC59] a Story that ended before it was reached is skipped, an author without Stories too', async ({ page }) => {
  const server = await fakeStories(page, { boris: 3, vera: 1, gleb: 1 });
  server.gone.push('boris-2');
  server.stories.vera = [];
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  await expect.poll(() => bars(page)).toHaveLength(2);

  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-3');
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'gleb-1');
  await expect(viewer(page).getByText(unavailable)).toHaveCount(0);

  await inViewer(page, 'Previous').click();
  await expectOpen(page, 'boris-3');
});

for (const [name, end] of [
  ['the list is empty', (server: Awaited<ReturnType<typeof fakeStories>>) => (server.stories.boris = [])],
  ['its Stories end one by one', (server: Awaited<ReturnType<typeof fakeStories>>) => server.gone.push('boris-1', 'boris-2')],
] as const) {
  test(`[010-AC59] nothing is left of the pressed author, ${name}: it is said, and the circle leaves the row`, async ({ page }) => {
    const server = await fakeStories(page, { boris: 2, vera: 1 });
    end(server);

    await openFromRow(page, 'boris');

    await expect(viewer(page).getByText(unavailable)).toBeVisible();
    await expect(inViewer(page, 'Try again')).toHaveCount(0);
    await inViewer(page, 'Close').click();
    await expect.poll(() => authorNames(page)).toEqual(['vera']);
  });
}

test('[010-AC60] an expired link is changed for a new one, nobody notices', async ({ page }) => {
  const server = await fakeStories(page, { boris: 1 });
  const refused = await refuseFiles(page, ['boris-1']);
  // the second link works
  await page.route('**/api/stories/boris-1/links', (route) => {
    if (server.links.length === 1) refused.clear();
    return route.fallback();
  });

  await openFromRow(page, 'boris');

  await seen(page);
  expect(server.links).toEqual(['boris-1', 'boris-1']);
  await expect(viewer(page).getByText(failed)).toHaveCount(0);
});

test('[010-AC60] when the new link fails too, it is said; one can try again or go on', async ({ page }) => {
  const server = await fakeStories(page, { boris: 2 });
  const refused = await refuseFiles(page, ['boris-1']);
  await openFromRow(page, 'boris');
  await expect(viewer(page).getByRole('alert')).toContainText(failed);
  expect(server.links.filter((id) => id === 'boris-1')).toHaveLength(2);
  // it was not seen
  expect(server.views).toEqual([]);
  expect((await bars(page))[0]).toBe(0);

  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-2');
  await seen(page);
  await inViewer(page, 'Previous').click();
  await expect(viewer(page).getByText(failed)).toBeVisible();

  refused.clear();
  await inViewer(page, 'Try again').click();
  await seen(page);
  await expectOpen(page, 'boris-1');
});

test('[010-AC61] [010-AC64] back at a watched Story whose link has expired: unavailable, and one can go on', async ({ page }) => {
  const server = await fakeStories(page, { boris: 2 });
  const refused = await refuseFiles(page, []);
  await openFromRow(page, 'boris');
  await seen(page);
  await expect.poll(() => server.views).toEqual(['boris-1']);
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-2');
  await seen(page);
  refused.add('boris-1');

  await inViewer(page, 'Previous').click();

  await expect(viewer(page).getByText(unavailable)).toBeVisible();
  await expect(inViewer(page, 'Try again')).toHaveCount(0);
  expect(await bars(page)).toHaveLength(2);
  await inViewer(page, 'Next').click();
  await seen(page);
  await expectOpen(page, 'boris-2');
});

test('[010-AC72] a view that was not saved is sent again while the viewer is open, without a word', async ({ page }) => {
  const server = await fakeStories(page, { boris: 2 });
  server.viewsFail = true;
  await openFromRow(page, 'boris');
  await seen(page);
  await expect.poll(() => server.views).toEqual(['boris-1']);
  await inViewer(page, 'Pause').click();
  await expect(viewer(page).getByRole('alert')).toHaveCount(0);

  // the Story is not on the screen any more, but its view is still sent
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-2');
  const count = (id: string) => server.views.filter((view) => view === id).length;
  await expect.poll(() => count('boris-1'), { timeout: 15_000 }).toBe(2);
  server.viewsFail = false;
  await expect.poll(() => count('boris-1'), { timeout: 15_000 }).toBe(3);
  await expect(viewer(page).getByRole('alert')).toHaveCount(0);

  // saved, so it is not sent again
  await page.waitForTimeout(6_000);
  expect(count('boris-1')).toBe(3);
});

test('[010-AC72] after closing nothing is sent again', async ({ page }) => {
  const server = await fakeStories(page, { boris: 1 });
  server.viewsFail = true;
  await openFromRow(page, 'boris');
  await expect.poll(() => server.views).toHaveLength(1);

  await page.keyboard.press('Escape');
  await expect(viewer(page)).toHaveCount(0);
  await page.waitForTimeout(6_000);
  expect(server.views).toHaveLength(1);
});
