import type { APIRequestContext, Locator, PlaywrightWorkerArgs, Route } from '@playwright/test';
import { picture } from './create-window';
import { createAccount, expect, test, uniqueName, visitorAddress, type Page } from './fixtures';
import { blue, png } from './pictures';
import { sleepingServer, wakingText } from './sleeping-server';
import { chooseFile, framed, inStoryWindow, openStoryWindow, savedStories, storyWindow } from './stories';

const namesUrl = '**/api/usernames*';
const nobody = 'No such username';
const photo = picture('red.png', png(90, 160));
const people = Array.from({ length: 11 }, (_, i) => `person.${i + 10}`);

const field = (page: Page) => storyWindow(page).getByRole('textbox', { name: 'Username' });
const hints = (page: Page) => storyWindow(page).getByRole('list', { name: 'Username' }).getByRole('button');
const mentionButton = (page: Page) => inStoryWindow(page, 'Mention');
const sticker = (page: Page, username: string) => storyWindow(page).getByRole('group', { name: `@${username}`, exact: true });
const stickers = (page: Page) => storyWindow(page).getByRole('group', { name: /^@/ });

async function openReady(page: Page) {
  await openStoryWindow(page);
  await chooseFile(page, photo);
  await expect(framed(page, 'red.png')).toBeVisible();
}

async function mention(page: Page, username: string) {
  await mentionButton(page).click();
  await field(page).fill(username);
  await hints(page).filter({ hasText: new RegExp(`^@?${username.replaceAll('.', '\\.')}$`) }).click();
  await expect(sticker(page, username)).toBeVisible();
}

// answers as the server does, from these names
async function fakeNames(page: Page, names = people) {
  await page.route(namesUrl, (route) => {
    const query = new URL(route.request().url()).searchParams;
    const without = (query.get('without') ?? '').split(',');
    return route.fulfill({ json: { usernames: names.filter((name) => name.startsWith(query.get('start')!) && !without.includes(name)).slice(0, 8) } });
  });
}

// accounts whose names begin alike
async function makePeople(playwright: PlaywrightWorkerArgs['playwright'], endings: string[]) {
  const start = uniqueName();
  const names = endings.map((ending) => `${start}${ending}`);
  for (const username of names) {
    const request: APIRequestContext = await playwright.request.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
    await createAccount(request, { username, email: `${username}@example.com` });
    await request.dispose();
  }
  return { start, names };
}

const box = async (place: Locator) => (await place.boundingBox())!;

// the centre of the sticker in % of the frame, and whether it is whole inside
async function placeOf(page: Page, username: string) {
  const [frame, own] = [await box(framed(page, 'red.png')), await box(sticker(page, username))];
  return {
    x: ((own.x + own.width / 2 - frame.x) / frame.width) * 100,
    y: ((own.y + own.height / 2 - frame.y) / frame.height) * 100,
    // half a pixel is lost in rounding
    inside:
      own.x >= frame.x - 0.5 &&
      own.y >= frame.y - 0.5 &&
      own.x + own.width <= frame.x + frame.width + 0.5 &&
      own.y + own.height <= frame.y + frame.height + 0.5,
  };
}

async function dragTo(page: Page, username: string, x: number, y: number) {
  const [frame, own] = [await box(framed(page, 'red.png')), await box(sticker(page, username))];
  await page.mouse.move(own.x + own.width / 2, own.y + own.height / 2);
  await page.mouse.down();
  await page.mouse.move(frame.x + (frame.width * x) / 100, frame.y + (frame.height * y) / 100, { steps: 5 });
  await page.mouse.up();
}

test('[010-AC17] names that begin with the letters are offered, without oneself and those already mentioned', async ({ page, account, playwright }) => {
  const { start, names } = await makePeople(playwright, ['a', 'b', '_c']);
  await openReady(page);
  await mentionButton(page).click();
  await expect(field(page)).toBeFocused();
  // nothing is asked or said before the first letter
  await expect(hints(page)).toHaveCount(0);
  await expect(storyWindow(page).getByText(nobody)).toHaveCount(0);

  await field(page).fill(start);
  await expect(hints(page)).toHaveCount(3);
  // as people type names elsewhere
  await field(page).fill(`@${start.toUpperCase()}a`);
  await expect(hints(page)).toHaveText([new RegExp(`${names[0]}$`)]);

  await hints(page).click();
  await mentionButton(page).click();
  await field(page).fill(start);
  await expect(hints(page)).toHaveCount(2);
  await expect(hints(page).filter({ hasText: names[0] })).toHaveCount(0);

  await field(page).fill(account!.username);
  await expect(storyWindow(page).getByText(nobody)).toBeVisible();
});

test('[010-AC18] nobody is found: it is said, but not while the names load', async ({ page }) => {
  const held: Route[] = [];
  await page.route(namesUrl, (route) => void held.push(route));
  await openReady(page);
  await mentionButton(page).click();
  await field(page).fill('nobody.has.this');
  await expect.poll(() => held.length).toBe(1);

  await expect(storyWindow(page).getByRole('status', { name: 'Loading' })).toBeVisible();
  await expect(storyWindow(page).getByText(nobody)).toHaveCount(0);

  await held[0]!.fallback();
  await expect(storyWindow(page).getByText(nobody)).toBeVisible();
  await expect(storyWindow(page).getByRole('status', { name: 'Loading' })).toHaveCount(0);
});

test('[010-AC19] [010-AC24] a chosen name becomes a sticker, two of them are published where they stand', async ({ page, account, playwright }) => {
  const { names } = await makePeople(playwright, ['a', 'b']);
  await openReady(page);

  await mention(page, names[0]!);
  await expect(sticker(page, names[0]!)).toHaveText(`@${names[0]}`);
  // the arrow keys work at once
  await expect(sticker(page, names[0]!)).toBeFocused();
  await expect(field(page)).toHaveCount(0);
  await mention(page, names[1]!);
  await dragTo(page, names[0]!, 40, 20);
  const places = [await placeOf(page, names[0]!), await placeOf(page, names[1]!)];
  expect(Math.abs(places[0]!.x - 40) + Math.abs(places[0]!.y - 20)).toBeLessThan(2);

  await inStoryWindow(page, 'Share').click();
  await expect(storyWindow(page)).toHaveCount(0);

  const [story] = await savedStories(page.request, account!.username);
  const saved = story!.mentions as { username: string; x: number; y: number }[];
  expect(saved.map(({ username }) => username).sort()).toEqual(names);
  for (const [i, name] of names.entries()) {
    const { x, y } = saved.find(({ username }) => username === name)!;
    expect(Math.abs(x - places[i]!.x) + Math.abs(y - places[i]!.y)).toBeLessThan(1);
  }
});

test('[010-AC20] a sticker is moved with the mouse and stays whole in the frame', async ({ page }) => {
  // the longest name there can be
  const long = 'w'.repeat(30);
  await fakeNames(page, ['anna', long]);
  await openReady(page);
  await mention(page, long);
  await mention(page, 'anna');

  for (const name of ['anna', long]) {
    for (const [x, y] of [[-40, -20], [150, 130], [50, 50]] as const) {
      await dragTo(page, name, x, y);
      const place = await placeOf(page, name);
      expect(place.inside).toBe(true);
      if (x === 50) expect(Math.abs(place.x - 50) + Math.abs(place.y - 50)).toBeLessThan(2);
    }
  }
});

test('[010-AC20] the arrow keys move a sticker and stop at the edges', async ({ page }) => {
  await fakeNames(page, ['anna']);
  await openReady(page);
  await mention(page, 'anna');
  const start = await placeOf(page, 'anna');

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  const next = await placeOf(page, 'anna');
  expect(next.x).toBeGreaterThan(start.x + 0.5);
  expect(next.y).toBeLessThan(start.y - 0.5);

  for (const key of ['ArrowLeft', 'ArrowDown']) for (let i = 0; i < 60; i++) await page.keyboard.press(key);
  const corner = await placeOf(page, 'anna');
  expect(corner.inside).toBe(true);
  expect(corner.x).toBeLessThan(20);
  expect(corner.y).toBeGreaterThan(90);
});

test.describe('with a finger', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 640 } });

  test('[010-AC20] a finger moves a sticker and does not scroll the window', async ({ page }) => {
    await fakeNames(page, ['anna']);
    await openReady(page);
    await mention(page, 'anna');
    await sticker(page, 'anna').scrollIntoViewIfNeeded();
    const [frame, own] = [await box(framed(page, 'red.png')), await box(sticker(page, 'anna'))];
    const from = { x: own.x + own.width / 2, y: own.y + own.height / 2 };
    const to = { x: frame.x + frame.width * 0.6, y: frame.y + frame.height * 0.2 };
    const session = await page.context().newCDPSession(page);

    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let step = 1; step <= 8; step++) {
      const point = { x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 };
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    const place = await placeOf(page, 'anna');
    expect(Math.abs(place.x - 60) + Math.abs(place.y - 20)).toBeLessThan(2);
    expect((await box(framed(page, 'red.png'))).y).toBe(frame.y);
  });
});

test('[010-AC21] a removed sticker is gone, the others stay', async ({ page }) => {
  await fakeNames(page);
  await openReady(page);
  for (const name of people.slice(0, 3)) await mention(page, name);
  await dragTo(page, people[2]!, 40, 80);
  const before = [await placeOf(page, people[0]!), await placeOf(page, people[2]!)];

  await inStoryWindow(page, `Remove @${people[1]}`).click();

  await expect(stickers(page)).toHaveCount(2);
  expect([await placeOf(page, people[0]!), await placeOf(page, people[2]!)]).toEqual(before);
  // the person can be mentioned again
  await mention(page, people[1]!);
});

test('[010-AC22] the 11th mention is not added, and it is said', async ({ page }) => {
  await fakeNames(page);
  await openReady(page);
  const tooMany = storyWindow(page).getByText('No more than 10 mentions');
  for (const name of people.slice(0, 10)) await mention(page, name);
  await expect(tooMany).toHaveCount(0);

  await mentionButton(page).click();

  await expect(tooMany).toBeVisible();
  await expect(field(page)).toHaveCount(0);
  await expect(stickers(page)).toHaveCount(10);

  await inStoryWindow(page, `Remove @${people[0]}`).click();
  await expect(tooMany).toHaveCount(0);
});

test('[010-AC23] at every width a sticker stands on the same place of the frame and takes the same part of it', async ({ page }) => {
  await fakeNames(page, ['anna']);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openReady(page);
  await mention(page, 'anna');
  await dragTo(page, 'anna', 30, 70);
  const look = async () => {
    const share = (await box(sticker(page, 'anna'))).width / (await box(framed(page, 'red.png'))).width;
    return { ...(await placeOf(page, 'anna')), share };
  };
  const wide = await look();

  await page.setViewportSize({ width: 360, height: 640 });

  const narrow = await look();
  expect(narrow.inside).toBe(true);
  expect(Math.abs(narrow.x - wide.x) + Math.abs(narrow.y - wide.y)).toBeLessThan(1);
  expect(Math.abs(narrow.share - wide.share)).toBeLessThan(0.02);
});

test('[010-AC15] [010-AC45] another file and a refusal of the server leave the stickers where they were', async ({ page }) => {
  await fakeNames(page, ['anna']);
  await page.route('**/api/story-files*', (route) => route.fulfill({ status: 422, json: { code: 'photo_rejected', reason: 'broken' } }));
  await openReady(page);
  await mention(page, 'anna');
  await dragTo(page, 'anna', 40, 20);

  await inStoryWindow(page, 'Share').click();
  await expect(storyWindow(page).getByRole('alert')).toHaveText("red.png: couldn't open the file");
  const { x, y } = await placeOf(page, 'anna');
  expect(Math.abs(x - 40) + Math.abs(y - 20)).toBeLessThan(2);

  // the same name, so that the frame is found in the same way
  await chooseFile(page, picture('red.png', png(90, 160, [[blue]])));
  await expect(storyWindow(page).getByRole('alert')).toHaveCount(0);
  const after = await placeOf(page, 'anna');
  expect(Math.abs(after.x - x) + Math.abs(after.y - y)).toBeLessThan(0.5);
});

test('[010-AC33] while the Story may exist, mentions cannot be changed', async ({ page }) => {
  await fakeNames(page, ['anna']);
  await page.route('**/api/stories', (route) => route.abort('connectionreset'));
  await openReady(page);
  await mention(page, 'anna');

  await inStoryWindow(page, 'Share').click();

  await expect(inStoryWindow(page, 'Try again')).toBeVisible();
  await expect(storyWindow(page).getByText('@anna', { exact: true })).toBeVisible();
  await expect(stickers(page)).toHaveCount(0);
  await expect(mentionButton(page)).toHaveCount(0);
  await expect(inStoryWindow(page, 'Remove @anna')).toHaveCount(0);
});

test('[010-AC63] names that did not load: an error and «Try again», those already shown stay', async ({ page }) => {
  await openReady(page);
  const refuse = (route: Route) => route.fulfill({ status: 500, json: { code: 'server_error' } });
  await page.route(namesUrl, refuse);
  await mentionButton(page).click();
  await field(page).fill('per');
  await expect(inStoryWindow(page, 'Try again')).toBeVisible();
  await expect(storyWindow(page).getByText(nobody)).toHaveCount(0);

  await page.unroute(namesUrl, refuse);
  await fakeNames(page);
  await inStoryWindow(page, 'Try again').click();
  await expect(hints(page)).toHaveCount(8);

  await page.route(namesUrl, refuse);
  await field(page).fill('person.1');
  await expect(inStoryWindow(page, 'Try again')).toBeVisible();
  await expect(hints(page)).toHaveCount(8);
});

test('[010-AC63] without internet it is said in place of the names, and they come by themselves', async ({ page, context, playwright }) => {
  // the real server: a made-up answer would come without internet too
  const { start } = await makePeople(playwright, ['a', 'b']);
  await openReady(page);
  await mentionButton(page).click();
  await context.setOffline(true);
  await field(page).fill(start);

  await expect(storyWindow(page).getByText('No internet connection')).toBeVisible();
  await expect(storyWindow(page).getByText(nobody)).toHaveCount(0);

  await context.setOffline(false);
  await expect(hints(page)).toHaveCount(2);
  await context.setOffline(true);
  await page.waitForTimeout(300);
  await expect(hints(page)).toHaveCount(2);
});

test('[010-AC63] while the server wakes up, the message stands in place of the names', async ({ page }) => {
  await page.clock.install();
  await openReady(page);
  await mentionButton(page).click();
  await page.clock.fastForward(16 * 60_000);
  const server = await sleepingServer(page);
  await field(page).fill('nobody.has.this');
  await page.clock.fastForward(1_000);
  await expect.poll(() => server.count('GET /api/usernames')).toBe(1);

  await page.clock.fastForward(5_000);
  await expect(storyWindow(page).getByText(wakingText)).toBeVisible();

  await server.wake();
  await expect(storyWindow(page).getByText(nobody)).toBeVisible();
});
