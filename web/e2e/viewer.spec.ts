import type { Route } from '@playwright/test';
import { expect, filesUrl, test, webUrl, type Page } from './fixtures';
import { colourAt } from './colours';
import { blue, green } from './pictures';
import { sleepingServer, wakingText } from './sleeping-server';
import {
  authorNames,
  authors,
  bars,
  expectOpen,
  fakeStories,
  fakeTray,
  holdLinks,
  inViewer,
  madeUpNames,
  newAuthor,
  openFromRow,
  openPhoto,
  own,
  publishStory,
  storyWindow,
  viewer,
} from './stories';

const unavailable = 'Story unavailable';
const loadError = "Couldn't load. Check your connection and try again.";
const back = (page: Page) => page.evaluate(() => history.back());

// the bar of the open Story does not move
async function expectStill(page: Page, index = 0) {
  const before = (await bars(page))[index];
  await page.waitForTimeout(400);
  expect((await bars(page))[index]).toBe(before);
}
const expectMoving = async (page: Page, index = 0) => {
  const before = (await bars(page))[index]!;
  await expect.poll(async () => (await bars(page))[index]).toBeGreaterThan(before);
};

// a press on this part of the frame, 0 is the left edge
async function pressFrame(page: Page, x: number) {
  const box = (await openPhoto(page).boundingBox())!;
  await page.mouse.click(box.x + box.width * x, box.y + box.height / 2);
}

test('[010-AC49] [010-AC50] a circle opens the unseen Stories of its author, the oldest first', async ({ page, playwright }) => {
  const { username, stories } = await newAuthor(playwright, [[green], [blue], [green]]);
  // the first one was seen on another device
  expect((await page.request.put(`${webUrl}/api/stories/${stories[0]!.id}/view`)).status()).toBe(204);
  await fakeTray(page, [username]);

  await openFromRow(page, username);

  await expect(openPhoto(page)).toHaveAccessibleName(`Photo by ${username}`);
  await expect.poll(() => colourAt(openPhoto(page), 0.5, 0.5)).toBe('blue');
  await expect(viewer(page).getByText(username, { exact: true })).toBeVisible();
  await expect(viewer(page).getByRole('time')).toHaveText('just now');
  const [first, second, ...others] = await bars(page);
  expect(first).toBeLessThan(1);
  expect([second, others]).toEqual([0, []]);
  await expectMoving(page);
});

test('[010-AC50] the bars show which Story is open', async ({ page }) => {
  await fakeStories(page, { boris: 3 });
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  await expect(viewer(page).getByRole('time')).toHaveText('3h');

  await inViewer(page, 'Next').click();

  await expectOpen(page, 'boris-2');
  const [first, second, third] = await bars(page);
  expect([first, third]).toEqual([1, 0]);
  expect(second).toBeLessThan(0.9);
});

test('[010-AC23] [010-AC50] stickers stand where the author has put them, at every width, each on its own Story', async ({ page, playwright, account }) => {
  const [{ request, username }, other] = [await newAuthor(playwright, []), await newAuthor(playwright, [])];
  await publishStory(request, { mentions: [{ username: account!.username, x: 30, y: 25 }, { username: other.username, x: 65, y: 70 }] });
  await publishStory(request, { mentions: [{ username: other.username, x: 50, y: 40 }] });
  await fakeTray(page, [username]);
  // the next Story loads behind the open one, with its stickers
  const sticker = (name: string) => viewer(page).getByText(`@${name}`, { exact: true }).filter({ visible: true });
  // the centre of a sticker and its width, in % of the frame
  const placeOf = async (name: string) => {
    const [frame, own] = [(await openPhoto(page).boundingBox())!, (await sticker(name).boundingBox())!];
    return [
      ((own.x + own.width / 2 - frame.x) / frame.width) * 100,
      ((own.y + own.height / 2 - frame.y) / frame.height) * 100,
      (own.width / frame.width) * 100,
    ] as const;
  };

  await openFromRow(page, username);
  await inViewer(page, 'Pause').click();

  await expect(sticker(other.username)).toBeVisible();
  const [, , share] = await placeOf(other.username);
  for (const [width, height] of [[360, 640], [768, 1024], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    for (const [name, x, y] of [[account!.username, 30, 25], [other.username, 65, 70]] as const) {
      const place = await placeOf(name);
      expect(Math.abs(place[0] - x) + Math.abs(place[1] - y)).toBeLessThan(1);
    }
    expect(Math.abs((await placeOf(other.username))[2] - share)).toBeLessThan(2);
  }

  await inViewer(page, 'Next').click();
  await expect(sticker(account!.username)).toHaveCount(0);
  await expect(sticker(other.username)).toBeVisible();
  expect((await placeOf(other.username))[1]).toBeCloseTo(40, 0);
});

test('[010-AC7] «Your story» opens one\'s own active Stories, after them comes the first author of the row', async ({ page, account }) => {
  await fakeStories(page, { [account!.username]: 2, boris: 1 }, account!.username);
  await page.goto('/');

  await own(page).click();

  await expectOpen(page, `${account!.username}-1`);
  await expect(storyWindow(page)).toHaveCount(0);
  await inViewer(page, 'Next').click();
  await expectOpen(page, `${account!.username}-2`);
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-1');
});

test('[010-AC7] «Your story» waits for the name of the account, which can come after the row', async ({ page, account }) => {
  await fakeStories(page, { [account!.username]: 1 }, account!.username);
  const held: Route[] = [];
  await page.route('**/api/account', (route) => void held.push(route));
  await page.goto('/');
  await expect(own(page)).toBeDisabled();

  for (const route of held) await route.continue();
  await own(page).click();

  await expectOpen(page, `${account!.username}-1`);
});

test('[010-AC51] a photo is shown for 5 seconds, then the next Story, the next author and the end', async ({ page }) => {
  await fakeStories(page, { boris: 2, vera: 1 });
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  const start = Date.now();

  await page.waitForTimeout(4_000);
  await expectOpen(page, 'boris-1');
  await expect(openPhoto(page)).toHaveAttribute('src', /boris-2$/, { timeout: 3_000 });
  const shown = Date.now() - start;
  expect(shown).toBeGreaterThan(4_700);
  expect(shown).toBeLessThan(6_500);

  await expect(openPhoto(page)).toHaveAttribute('src', /vera-1$/, { timeout: 7_000 });
  await expect(viewer(page)).toHaveCount(0, { timeout: 7_000 });
  await expect(page).toHaveURL('/');
});

test('[010-AC51] after the last shown author the next part of the row is loaded, once', async ({ page }) => {
  const names = madeUpNames(21);
  const { row } = await fakeStories(page, Object.fromEntries(names.map((name) => [name, 1])));
  await openFromRow(page, 'author.19');
  await expectOpen(page, 'author.19-1');

  await inViewer(page, 'Next').click();
  await expectOpen(page, 'author.20-1');
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'author.21-1');

  expect(row.asked).toEqual(['', '20']);
  await inViewer(page, 'Next').click();
  await expect(viewer(page)).toHaveCount(0);
});

test('[010-AC51] [010-AC63] when the next part of the row fails, it is said, and «Try again» goes on', async ({ page }) => {
  const names = madeUpNames(21);
  const { row } = await fakeStories(page, Object.fromEntries(names.map((name) => [name, 1])));
  await page.goto('/');
  await expect(authors(page)).toHaveCount(20);
  // now: the row itself asks for the next part when its end is seen
  row.fails = true;
  await authors(page).nth(18).click();
  await expectOpen(page, 'author.19-1');
  await inViewer(page, 'Next').click();
  await expectOpen(page, 'author.20-1');
  await inViewer(page, 'Next').click();
  await expect(viewer(page).getByText(loadError)).toBeVisible();

  // what was shown is still there
  await inViewer(page, 'Previous').click();
  await expectOpen(page, 'author.20-1');
  await inViewer(page, 'Next').click();
  row.fails = false;
  await inViewer(page, 'Try again').click();

  await expectOpen(page, 'author.21-1');
});

const ways = [
  ['the parts of the frame', (page: Page) => pressFrame(page, 0.8), (page: Page) => pressFrame(page, 0.2)],
  ['the buttons', (page: Page) => inViewer(page, 'Next').click(), (page: Page) => inViewer(page, 'Previous').click()],
  ['the arrow keys', (page: Page) => page.keyboard.press('ArrowRight'), (page: Page) => page.keyboard.press('ArrowLeft')],
] as const;

for (const [name, next, previous] of ways) {
  test(`[010-AC52] ${name} lead to the Story beside, also of another author`, async ({ page }) => {
    await fakeStories(page, { boris: 2, vera: 1 });
    await openFromRow(page, 'boris');
    await expectOpen(page, 'boris-1');

    await next(page);
    await expectOpen(page, 'boris-2');
    await next(page);
    await expectOpen(page, 'vera-1');
    expect(await bars(page)).toHaveLength(1);

    await previous(page);
    await expectOpen(page, 'boris-2');
    expect((await bars(page))[0]).toBe(1);
    await previous(page);
    await expectOpen(page, 'boris-1');

    // the very first one starts again
    await expect.poll(async () => (await bars(page))[0]).toBeGreaterThan(0.2);
    await previous(page);
    expect((await bars(page))[0]).toBeLessThan(0.15);
    await expectOpen(page, 'boris-1');

    await next(page);
    await next(page);
    await expectOpen(page, 'vera-1');
    await next(page);
    await expect(viewer(page)).toHaveCount(0);
  });
}

test('[010-AC53] while the frame is held the bar stands still, and letting go does not turn over', async ({ page }) => {
  await fakeStories(page, { boris: 2 });
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  await expectMoving(page);
  const box = (await openPhoto(page).boundingBox())!;

  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  // longer than a photo is shown
  await page.waitForTimeout(5_200);
  await expectStill(page);
  await page.mouse.up();

  await expectOpen(page, 'boris-1');
  await expectMoving(page);
});

test('[010-AC53] «Pause» holds the bar until «Play»', async ({ page }) => {
  await fakeStories(page, { boris: 2 });
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  await expectMoving(page);

  await inViewer(page, 'Pause').click();
  await expectStill(page);
  await expect(inViewer(page, 'Pause')).toHaveCount(0);

  await inViewer(page, 'Play').click();
  await expectMoving(page);
});

test('[010-AC53] a Story opened by its link waits until the splash has gone, and is not seen before', async ({ page }) => {
  const server = await fakeStories(page, { boris: 2 });
  const release = await holdLinks(page, 'boris-2');
  await page.goto('/stories/boris');
  await expectOpen(page, 'boris-1');
  await page.waitForTimeout(700);
  await expect(page.locator('.splash')).toBeVisible();
  expect(await bars(page)).toEqual([0, 0]);
  expect(server.views).toEqual([]);

  release();
  await expect(page.locator('.splash')).toHaveCount(0);
  await expectMoving(page);
  await expect.poll(() => server.views).toEqual(['boris-1']);
  await expectOpen(page, 'boris-1');
});

test('[010-AC53] while another tab is open the bar stands still', async ({ page }) => {
  await fakeStories(page, { boris: 2 });
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  // a browser of the tests never hides its tabs, so the page is told about it
  const hide = (hidden: boolean) =>
    page.evaluate((isHidden) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: isHidden ? 'hidden' : 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);

  await hide(true);
  await expectStill(page);

  await hide(false);
  await expectMoving(page);
});

test('[010-AC54] while the file loads there is a placeholder, the time starts after it', async ({ page }) => {
  await fakeStories(page, { boris: 1 });
  const held: Route[] = [];
  await page.route(`${filesUrl}/**`, (route) => void held.push(route));
  await openFromRow(page, 'boris');
  await expect.poll(() => held.length).toBe(1);

  await expect(viewer(page).locator('[data-state="loading"]')).toBeVisible();
  await expect(viewer(page).locator('[data-state="loading"] line')).toHaveCount(12);
  await page.waitForTimeout(500);
  expect(await bars(page)).toEqual([0]);

  await held[0]!.fallback();
  await expect(viewer(page).locator('[data-state="ready"]')).toBeVisible();
  await expectMoving(page);
});

const exits = [
  ['the cross', (page: Page) => inViewer(page, 'Close').click()],
  ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ['«Back»', back],
] as const;

for (const [name, leave] of exits) {
  test(`[010-AC56] ${name} closes the viewer and leads back to the row`, async ({ page }) => {
    await fakeStories(page, { boris: 2, vera: 1 });
    await page.goto('/search');
    await openFromRow(page, 'vera');
    await expectOpen(page, 'vera-1');
    await page.evaluate(() => Object.assign(window, { sameTab: true }));

    await leave(page);

    await expect(viewer(page)).toHaveCount(0);
    await expect(page).toHaveURL('/');
    expect(await page.evaluate(() => 'sameTab' in window)).toBe(true);
    // «Back» leads where it did before
    await back(page);
    await expect(page).toHaveURL('/search');
  });

  test(`[010-AC56] ${name} leads from a link to Home`, async ({ page }) => {
    await fakeStories(page, { boris: 2 });
    await page.goto('/search');
    await page.goto('/stories/boris');
    await expectOpen(page, 'boris-1');

    await leave(page);

    await expect(page).toHaveURL('/');
    await expect(viewer(page)).toHaveCount(0);
    await expect(own(page)).toBeVisible();
    // the link is not in the history any more
    await back(page);
    await expect(page).toHaveURL('/search');
  });
}

test('[010-AC57] a link shows the unseen Stories of this author only, then Home', async ({ page, playwright }) => {
  const { username, stories } = await newAuthor(playwright, [[blue], [green]]);
  await page.request.put(`${webUrl}/api/stories/${stories[0]!.id}/view`);
  await fakeTray(page, [username, 'boris']);

  await page.goto(`/stories/${username}`);

  await expect.poll(() => colourAt(openPhoto(page), 0.5, 0.5)).toBe('green');
  expect(await bars(page)).toHaveLength(1);
  await inViewer(page, 'Next').click();
  await expect(page).toHaveURL('/');
  await expect(viewer(page)).toHaveCount(0);
});

test('[010-AC57] one\'s own link shows all active Stories', async ({ page, account }) => {
  await publishStory(page.request);
  await publishStory(page.request);

  await page.goto(`/stories/${account!.username}`);

  await expect(openPhoto(page)).toBeVisible();
  expect(await bars(page)).toHaveLength(2);
});

test('[010-AC58] no account, no Stories and all of them seen look the same', async ({ page, playwright, account }) => {
  const { username, stories } = await newAuthor(playwright);
  await page.request.put(`${webUrl}/api/stories/${stories[0]!.id}/view`);

  const texts = [];
  for (const name of ['nobody.has.this.name', account!.username, username, 'a%2Fb', '%25']) {
    await page.goto(`/stories/${name}`);
    await expect(viewer(page).getByText(unavailable, { exact: true })).toBeVisible();
    texts.push((await viewer(page).innerText()).replace(/^.*'s stories\n+/, ''));
  }
  expect(new Set(texts).size).toBe(1);

  await inViewer(page, 'Go to Home').click();
  await expect(page).toHaveURL('/');
  await expect(viewer(page)).toHaveCount(0);
});

test('[010-AC62] only the open Story and the next one are loaded', async ({ page }) => {
  const server = await fakeStories(page, { boris: 4, vera: 2 });
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  await inViewer(page, 'Pause').click();
  await page.waitForTimeout(500);
  expect(server.files).toEqual(['boris-1', 'boris-2']);
  expect(server.links).toEqual(['boris-1', 'boris-2']);

  await inViewer(page, 'Next').click();
  await expectOpen(page, 'boris-2');
  await page.waitForTimeout(500);
  // the one that was ready is not asked for again
  expect(server.files).toEqual(['boris-1', 'boris-2', 'boris-3']);
  expect(server.authors).toEqual(['boris']);
});

test('[010-AC63] the viewer loads, fails and is asked for again like a section', async ({ page }) => {
  await fakeStories(page, { boris: 1 });
  const held: Route[] = [];
  const hold = (route: Route) => void held.push(route);
  await page.route('**/api/stories?author=*', hold);
  await openFromRow(page, 'boris');
  await expect(viewer(page).getByRole('status', { name: 'Loading' })).toBeVisible();
  await expect(viewer(page).getByText(unavailable)).toHaveCount(0);

  await held[0]!.fulfill({ status: 500, json: { code: 'server_error' } });
  await expect(viewer(page).getByText(loadError)).toBeVisible();

  await page.unroute('**/api/stories?author=*', hold);
  await inViewer(page, 'Try again').click();
  await expectOpen(page, 'boris-1');
});

test('[010-AC63] when the next author fails, one can go back to what was shown', async ({ page }) => {
  await fakeStories(page, { boris: 1, vera: 1 });
  let fails = true;
  await page.route('**/api/stories?author=vera', (route) =>
    fails ? route.fulfill({ status: 500, json: { code: 'server_error' } }) : route.fallback(),
  );
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');
  await inViewer(page, 'Next').click();
  await expect(viewer(page).getByText(loadError)).toBeVisible();

  await inViewer(page, 'Previous').click();
  await expectOpen(page, 'boris-1');

  await inViewer(page, 'Next').click();
  fails = false;
  await inViewer(page, 'Try again').click();
  await expectOpen(page, 'vera-1');
});

test('[010-AC63] the viewer waits for a sleeping server', async ({ page }) => {
  await fakeStories(page, { boris: 1 });
  await page.clock.install();
  const server = await sleepingServer(page);
  const asked = page.waitForRequest('**/api/stories?author=*');
  await page.goto('/stories/boris');
  await asked;
  await expect(viewer(page).getByRole('status', { name: 'Loading' })).toBeVisible();

  await page.clock.fastForward(5_000);
  await expect(viewer(page).getByText(wakingText)).toBeVisible();

  await server.wake();
  await expectOpen(page, 'boris-1');
});

test('[010-AC63] without internet the viewer says so and loads when it returns', async ({ page, context }) => {
  await fakeStories(page, { boris: 1 });
  const server = await sleepingServer(page);
  const asked = page.waitForRequest('**/api/stories?author=*');
  await page.goto('/stories/boris');
  await asked;

  await context.setOffline(true);
  await expect(viewer(page).getByRole('alert').filter({ hasText: 'No internet connection' })).toBeVisible();

  await server.wake();
  await context.setOffline(false);
  await expectOpen(page, 'boris-1');
  await expect(viewer(page).getByText('No internet connection')).toHaveCount(0);
});

test('[010-AC49] the row stays as it was behind the viewer', async ({ page }) => {
  const { row } = await fakeStories(page, { boris: 1, vera: 1 });
  await openFromRow(page, 'boris');
  await expectOpen(page, 'boris-1');

  expect(row.asked).toEqual(['']);
  await page.keyboard.press('Escape');
  await expect(viewer(page)).toHaveCount(0);
  expect(await authorNames(page)).toContain('vera');
});
