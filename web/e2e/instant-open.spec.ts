import { expect, test, type Page } from './fixtures';
import { addFriend, circle, follow, sendInstant, viewer, waitingFor } from './instants';
import { serverError } from './panels';
import { png } from './pictures';
import { otherPerson } from './reactions';

const opening = '**/api/instants/*/open';
type Playwright = Parameters<typeof otherPerson>[0];

// somebody whose close friend I am
async function friend(page: Page, playwright: Playwright, username: string) {
  const person = await otherPerson(playwright);
  await follow(page.request, person.username);
  await addFriend(person.request, username);
  return person;
}
const width = (page: Page, username: string) =>
  viewer(page, username).getByRole('img', { name: `Instant from ${username}` }).evaluate((img: HTMLImageElement) => img.naturalWidth);

test('[015-AC9] [015-AC10] [015-AC11] from the oldest, each once, then it is gone', async ({ page, account, playwright }) => {
  const anna = await friend(page, playwright, account!.username);
  await sendInstant(anna.request, 'close', png(30, 40));
  await sendInstant(anna.request, 'close', png(50, 40));
  await page.goto('/messages');

  await circle(page, anna.username, 2).click();
  await expect.poll(() => width(page, anna.username)).toBe(30);
  await expect.poll(async () => (await waitingFor(page.request))[0]!.instants.length).toBe(1);
  await viewer(page, anna.username).getByRole('button', { name: 'Next Instant' }).click();
  await expect.poll(() => width(page, anna.username)).toBe(50);
  await expect(viewer(page, anna.username).getByRole('button', { name: 'Next Instant' })).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(viewer(page, anna.username)).toHaveCount(0);
  await expect(page).toHaveURL('/messages');
  await expect(page.getByRole('button', { name: /^New Instants from/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('main').getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^New Instants from/ })).toHaveCount(0);
  expect(await waitingFor(page.request)).toEqual([]);
});

test('[015-AC10] the cross and «Back» close it, what was not opened stays', async ({ page, account, playwright }) => {
  const anna = await friend(page, playwright, account!.username);
  for (let i = 0; i < 3; i++) await sendInstant(anna.request);
  await page.goto('/messages');

  await circle(page, anna.username, 3).click();
  await expect.poll(() => width(page, anna.username)).toBeGreaterThan(0);
  await viewer(page, anna.username).getByRole('button', { name: 'Close' }).click();
  await circle(page, anna.username, 2).click();
  await expect.poll(() => width(page, anna.username)).toBeGreaterThan(0);
  await page.goBack();
  await expect(viewer(page, anna.username)).toHaveCount(0);
  await expect(circle(page, anna.username, 1)).toBeVisible();
  await expect(page).toHaveURL('/messages');
});

test('[015-AC11] opened on another device, it is unavailable here', async ({ page, account, playwright }) => {
  const anna = await friend(page, playwright, account!.username);
  const id = await sendInstant(anna.request);
  await page.goto('/messages');
  await expect(circle(page, anna.username, 1)).toBeVisible();
  await page.request.post(`/api/instants/${id}/open`, { data: { requestId: crypto.randomUUID() } });

  await circle(page, anna.username, 1).click();

  await expect(viewer(page, anna.username).getByText('Instant unavailable')).toBeVisible();
  await viewer(page, anna.username).getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: /^New Instants from/ })).toHaveCount(0);
});

test('[015-AC11] when the answer or the photo was lost, «Try again» shows it', async ({ page, account, playwright }) => {
  const anna = await friend(page, playwright, account!.username);
  await sendInstant(anna.request);
  let lost = false;
  await page.route(opening, async (route) => {
    if (lost) return route.continue();
    lost = true;
    await route.fetch();
    await serverError(route);
  });
  let broken = false;
  await page.route('http://127.0.0.1:4102/**', (route) => {
    if (broken) return route.continue();
    broken = true;
    return route.abort();
  });
  await page.goto('/messages');
  await circle(page, anna.username, 1).click();

  for (let i = 0; i < 2; i++) await viewer(page, anna.username).getByRole('button', { name: 'Try again' }).click();

  await expect.poll(() => width(page, anna.username)).toBeGreaterThan(0);
});

test('[015-AC9] a new Instant is there when the tab is shown again', async ({ page, account, playwright }) => {
  const anna = await friend(page, playwright, account!.username);
  await page.goto('/messages');
  await expect(page.getByRole('main').getByText('Chats will appear here when you send or receive a message')).toBeVisible();
  await sendInstant(anna.request);
  const look = (state: string) =>
    page.evaluate((state) => {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await look('hidden');
  await look('visible');
  await expect(circle(page, anna.username, 1)).toBeVisible();
});
