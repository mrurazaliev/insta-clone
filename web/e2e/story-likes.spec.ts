import type { APIRequestContext, Route } from '@playwright/test';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { connectionLost, loadError, openStill, sendFailed, serverError, tooMany, unavailable, viewersPanel } from './panels';
import { blue, red } from './pictures';
import { sleepingServer, wakingText } from './sleeping-server';
import { bars, fakeStories, inViewer, newAuthor, openPhoto, publishStory, viewer } from './stories';

const like = (page: Page) => inViewer(page, 'Like');
const unlike = (page: Page) => inViewer(page, 'Unlike');
const alert = (page: Page) => viewer(page).getByRole('alert');
const seenBy = (page: Page, count: number) => inViewer(page, `Seen by ${count}`);

// what the author is told about a Story
const viewersOf = async (author: APIRequestContext, id: string) => (await author.get(`${webUrl}/api/stories/${id}/viewers`)).json();

test.describe('a like', () => {
  test('[010-AC73] is set and taken back at once, before the answers come', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    const id = stories[0]!.id;
    const held: Route[] = [];
    await page.route('**/api/stories/*/like', (route) => void held.push(route));
    await openStill(page, username);

    await like(page).click();
    await expect(unlike(page)).toBeVisible();
    await expect.poll(() => held.length).toBe(1);
    await unlike(page).click();
    await expect(like(page)).toBeVisible();

    // the second request waits for the first one, so the last word is the last one on the server too
    expect(held).toHaveLength(1);
    await held[0]!.fallback();
    await expect.poll(() => held.length).toBe(2);
    expect(held.map((route) => route.request().method())).toEqual(['PUT', 'DELETE']);
    await held[1]!.fallback();
    await expect.poll(async () => (await viewersOf(request, id)).likes).toBe(0);
    await expect(like(page)).toBeVisible();
  });

  test('[010-AC73] stays when the person goes on and comes back', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright, [[red], [blue]]);
    await openStill(page, username);

    await like(page).click();
    await expect.poll(async () => (await viewersOf(request, stories[0]!.id)).likes).toBe(1);
    await inViewer(page, 'Next').click();
    await expect(like(page)).toBeVisible();
    await inViewer(page, 'Previous').click();

    await expect(unlike(page)).toBeVisible();
  });

  test('[010-AC68] is set and taken back at a watched Story', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright, [[red], [blue]]);
    const id = stories[0]!.id;
    await openStill(page, username);
    expect((await page.request.put(`${webUrl}/api/stories/${id}/view`)).status()).toBe(204);
    await inViewer(page, 'Next').click();
    await inViewer(page, 'Previous').click();
    await expect(openPhoto(page)).toBeVisible();

    await like(page).click();
    await expect.poll(async () => (await viewersOf(request, id)).likes).toBe(1);
    await unlike(page).click();
    await expect.poll(async () => (await viewersOf(request, id)).likes).toBe(0);
  });

  test('[010-AC75] returns when the server fails', async ({ page }) => {
    await fakeStories(page, { boris: 1 });
    let answer = serverError;
    await page.route('**/api/stories/*/like', (route) => answer(route));
    await openStill(page, 'boris');

    await like(page).click();
    await expect(alert(page)).toHaveText(sendFailed);
    await expect(like(page)).toBeVisible();

    answer = (route) => route.fulfill({ status: 204 });
    await like(page).click();
    await expect(unlike(page)).toBeVisible();
    await expect(alert(page)).toHaveCount(0);

    // taking it back can fail too
    answer = serverError;
    await unlike(page).click();
    await expect(alert(page)).toHaveText(sendFailed);
    await expect(unlike(page)).toBeVisible();
  });

  test('[010-AC75] returns without internet and is not sent later', async ({ page, context }) => {
    await fakeStories(page, { boris: 1 });
    const sent: string[] = [];
    await page.route('**/api/stories/*/like', async (route) => {
      sent.push(route.request().method());
      await route.fulfill({ status: 204 });
    });
    await openStill(page, 'boris');
    await context.setOffline(true);

    await like(page).click();
    await expect(alert(page).filter({ hasText: connectionLost })).toBeVisible();
    await expect(like(page)).toBeVisible();

    await context.setOffline(false);
    await page.waitForTimeout(1_000);
    expect(sent).toEqual([]);
  });

  test('[010-AC64] of a Story that was deleted meanwhile: it is unavailable, the next one opens', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright, [[red], [blue]]);
    await openStill(page, username);
    expect((await request.delete(`${webUrl}/api/stories/${stories[0]!.id}`)).status()).toBe(204);

    await like(page).click();
    await expect(alert(page)).toHaveText(unavailable);
    await expect(like(page)).toBeVisible();
    await expect(inViewer(page, 'Try again')).toHaveCount(0);

    await inViewer(page, 'Next').click();
    await expect(alert(page)).toHaveCount(0);
    await like(page).click();
    await expect.poll(async () => (await viewersOf(request, stories[1]!.id)).likes).toBe(1);
  });

  test('[010-AC89] the 61st in a minute is refused with a message', async ({ page, playwright }) => {
    const { username, stories, request } = await newAuthor(playwright);
    const address = `${webUrl}/api/stories/${stories[0]!.id}/like`;
    await openStill(page, username);
    for (let i = 0; i < 30; i++) {
      expect((await page.request.put(address)).status()).toBe(204);
      expect((await page.request.delete(address)).status()).toBe(204);
    }

    await like(page).click();

    await expect(alert(page)).toHaveText(tooMany);
    await expect(like(page)).toBeVisible();
    expect((await viewersOf(request, stories[0]!.id)).likes).toBe(0);
  });
});

// the first letter stands in place of the avatar
const withLetter = (username: string) => `${username.charAt(0).toUpperCase()}${username}`;

test.describe('who has seen the Story', () => {
  test('[010-AC69] [010-AC76] the author sees names, hearts and numbers, and has no «Like»', async ({ page, playwright, account }) => {
    const { id } = await publishStory(page.request);
    const [first, second] = [await newAuthor(playwright, []), await newAuthor(playwright, [])];
    await first.request.put(`${webUrl}/api/stories/${id}/like`);
    await second.request.put(`${webUrl}/api/stories/${id}/view`);

    await openStill(page, account!.username);
    await expect(like(page)).toHaveCount(0);
    await seenBy(page, 2).click();

    const list = viewersPanel(page);
    await expect(list).toHaveAccessibleName('Seen by 2');
    await expect(list.getByText('Likes: 1', { exact: true })).toBeVisible();
    // the last one who came is the first one
    await expect(list.getByRole('listitem')).toHaveText([second.username, first.username].map(withLetter));
    const hearts = list.getByRole('listitem').getByRole('img', { name: 'Like', exact: true });
    await expect(hearts).toHaveCount(1);
    await expect(list.getByRole('listitem').filter({ hasText: first.username }).getByRole('img')).toBeVisible();
  });

  test('[010-AC69] a viewer is not shown how many have seen it', async ({ page, playwright }) => {
    const { username } = await newAuthor(playwright);
    await openStill(page, username);
    await expect(like(page)).toBeVisible();
    await expect(viewer(page).getByText(/Seen by|Likes/)).toHaveCount(0);
  });

  test('[010-AC69] the button takes the newer number from the list', async ({ page, playwright, account }) => {
    const { id } = await publishStory(page.request);
    await openStill(page, account!.username);
    const { request, username } = await newAuthor(playwright, []);
    await request.put(`${webUrl}/api/stories/${id}/view`);

    await seenBy(page, 0).click();
    await expect(viewersPanel(page).getByRole('listitem')).toHaveText([withLetter(username)]);
    await expect(viewersPanel(page)).toHaveAccessibleName('Seen by 1');
    await page.keyboard.press('Escape');

    await expect(viewersPanel(page)).toHaveCount(0);
    await expect(seenBy(page, 1)).toBeFocused();
  });

  test('[010-AC70] nobody yet', async ({ page, account }) => {
    await publishStory(page.request);
    await openStill(page, account!.username);
    await seenBy(page, 0).click();
    await expect(viewersPanel(page).getByText('No views yet', { exact: true })).toBeVisible();

    await prefer(page.request, { locale: 'ru' });
    await page.reload();
    await page.getByRole('button', { name: 'Посмотрели: 0', exact: true }).click();
    await expect(page.getByText('Пока никто не посмотрел', { exact: true })).toBeVisible();
  });

  test('[010-AC53] while the list is open the Story stands still', async ({ page, account }) => {
    await fakeStories(page, { [account!.username]: 2 }, account!.username);
    await fakeViewers(page, 3);
    await page.goto(`/stories/${account!.username}`);
    await expect(openPhoto(page)).toBeVisible();
    await viewer(page).getByRole('button', { name: /^Seen by/ }).click();
    await expect(viewersPanel(page).getByRole('listitem')).toHaveCount(3);

    const still = () => page.locator('[data-bar] > span').first().evaluate((bar) => bar.getBoundingClientRect().width);
    const before = await still();
    await page.waitForTimeout(400);
    expect(await still()).toBe(before);

    await page.keyboard.press('Escape');
    await expect.poll(async () => (await bars(page))[0]).toBeGreaterThan(0.2);
  });

  test('[010-AC64] of a deleted Story: it is unavailable, without «Try again»', async ({ page, account }) => {
    const { id } = await publishStory(page.request);
    await publishStory(page.request);
    await openStill(page, account!.username);
    expect((await page.request.delete(`${webUrl}/api/stories/${id}`)).status()).toBe(204);

    await seenBy(page, 0).click();
    await expect(viewersPanel(page).getByText(unavailable, { exact: true })).toBeVisible();
    await expect(viewersPanel(page).getByRole('button', { name: 'Try again' })).toHaveCount(0);

    await page.keyboard.press('Escape');
    await inViewer(page, 'Next').click();
    await seenBy(page, 0).click();
    await expect(viewersPanel(page).getByText('No views yet')).toBeVisible();
  });

  test('[010-AC63] the list loads, fails and is asked for again', async ({ page, account }) => {
    await fakeStories(page, { [account!.username]: 1 }, account!.username);
    await fakeViewers(page, 2);
    const held: Route[] = [];
    const hold = (route: Route) => void held.push(route);
    await page.route('**/api/stories/*/viewers*', hold);
    await openStill(page, account!.username);
    await seenBy(page, 0).click();

    await expect(viewersPanel(page).getByRole('status', { name: 'Loading' })).toBeVisible();
    await expect(viewersPanel(page).getByText('No views yet')).toHaveCount(0);
    await serverError(held[0]!);
    await expect(viewersPanel(page).getByText(loadError)).toBeVisible();

    await page.unroute('**/api/stories/*/viewers*', hold);
    await viewersPanel(page).getByRole('button', { name: 'Try again' }).click();
    await expect(viewersPanel(page).getByRole('listitem')).toHaveCount(2);
  });

  test('[010-AC69] [010-AC63] the next part comes by itself; when it fails, those who are shown stay', async ({ page, account }) => {
    await fakeStories(page, { [account!.username]: 1 }, account!.username);
    const server = await fakeViewers(page, 45);
    await openStill(page, account!.username);
    await seenBy(page, 0).click();
    const people = viewersPanel(page).getByRole('listitem');
    await expect(people).toHaveCount(20);
    await page.waitForTimeout(300);
    expect(server.asked).toEqual(['']);

    server.fails = true;
    await people.last().scrollIntoViewIfNeeded();
    await expect(viewersPanel(page).getByText(loadError)).toBeVisible();
    await expect(people).toHaveCount(20);

    server.fails = false;
    await viewersPanel(page).getByRole('button', { name: 'Try again' }).click();
    await expect(people).toHaveCount(40);
    await people.last().scrollIntoViewIfNeeded();
    await expect(people).toHaveCount(45);
    expect(server.asked).toEqual(['', '20', '20', '40']);
  });

  test('[010-AC63] the list waits for a sleeping server', async ({ page, account }) => {
    await fakeStories(page, { [account!.username]: 1 }, account!.username);
    await fakeViewers(page, 2);
    await page.clock.install();
    await openStill(page, account!.username);
    const server = await sleepingServer(page);
    const asked = page.waitForRequest('**/api/stories/*/viewers*');
    await seenBy(page, 0).click();
    await asked;

    await page.clock.fastForward(5_000);
    await expect(viewersPanel(page).getByText(wakingText)).toBeVisible();

    await server.wake();
    await expect(viewersPanel(page).getByRole('listitem')).toHaveCount(2);
  });

  test('[010-AC63] without internet the list says so and loads when it returns', async ({ page, context, account }) => {
    await fakeStories(page, { [account!.username]: 1 }, account!.username);
    await fakeViewers(page, 2);
    await openStill(page, account!.username);
    await context.setOffline(true);
    await seenBy(page, 0).click();
    await expect(viewersPanel(page).getByText('No internet connection')).toBeVisible();

    await context.setOffline(false);
    await expect(viewersPanel(page).getByRole('listitem')).toHaveCount(2);
    await expect(viewersPanel(page).getByText('No internet connection')).toHaveCount(0);
  });
});

// Answers for the list as the server does, with so many people. The test can make it fail.
async function fakeViewers(page: Page, count: number) {
  const server = { asked: [] as string[], fails: false };
  const people = Array.from({ length: count }, (_, i) => ({ username: `viewer.${i + 1}`, liked: false }));
  await page.route('**/api/stories/*/viewers*', async (route) => {
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    server.asked.push(after);
    if (server.fails) return serverError(route);
    const end = Number(after) + 20;
    await route.fulfill({ json: { views: count, likes: 0, viewers: people.slice(Number(after), end), next: end < count ? String(end) : null } });
  });
  return server;
}
