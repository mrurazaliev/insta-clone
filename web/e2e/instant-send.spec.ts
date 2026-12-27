import { devices, type Route } from '@playwright/test';
import { expect, test, webUrl } from './fixtures';
import { addFriend, choosePhoto, follow, group, inWindow, main, newInstant, sendWindow, waitingFor } from './instants';
import { sendFailed, serverError, tooMany } from './panels';
import { otherPerson } from './reactions';

const sending = '**/api/instants';
const photo = (page: Parameters<typeof sendWindow>[0]) => sendWindow(page).getByRole('img');

test('[015-AC5] [015-AC6] a chosen photo is shown and goes only to close friends', async ({ page, account, playwright }) => {
  const [boris, vera] = [await otherPerson(playwright), await otherPerson(playwright)];
  for (const { request } of [boris, vera]) await follow(request, account!.username);
  await follow(page.request, vera.username);
  await addFriend(page.request, boris.username);
  await page.goto('/messages');
  await newInstant(page).click();
  await expect(inWindow(page, 'Send')).toBeDisabled();
  // a computer has no camera button
  await expect(inWindow(page, 'Take a photo')).toBeVisible();

  await choosePhoto(page);
  await expect(photo(page)).toBeVisible();
  await expect(group(page, 'Close friends')).toBeChecked();
  await inWindow(page, 'Send').click();

  await expect(sendWindow(page)).toHaveCount(0);
  await expect(main(page).getByRole('status').filter({ hasText: 'Instant sent' })).toBeVisible();
  expect((await waitingFor(boris.request)).map(({ username }) => username)).toEqual([account!.username]);
  expect(await waitingFor(vera.request)).toEqual([]);

  await newInstant(page).click();
  await choosePhoto(page);
  await group(page, 'Mutual follows').check();
  await inWindow(page, 'Send').click();
  await expect(sendWindow(page)).toHaveCount(0);
  expect(await waitingFor(vera.request)).toHaveLength(1);
});

test('[015-AC5] «Back» and Escape close the window, the section stays', async ({ page }) => {
  await page.goto('/messages');
  for (const close of [() => page.goBack(), () => page.keyboard.press('Escape')]) {
    await newInstant(page).click();
    await expect(sendWindow(page)).toBeVisible();
    await close();
    await expect(sendWindow(page)).toHaveCount(0);
    await expect(page).toHaveURL('/messages');
  }
});

test.describe('a phone', () => {
  const { viewport, userAgent, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, isMobile, hasTouch });

  test('[015-AC5] can take a photo with its camera', async ({ page }) => {
    await page.goto('/messages');
    await newInstant(page).click();
    await expect(inWindow(page, 'Take a photo')).toBeVisible();
    await expect(sendWindow(page).locator('input[capture="environment"]')).toHaveCount(1);
  });
});

test('[015-AC7] an empty group: it says so, the photo stays, another group can be chosen', async ({ page, account, playwright }) => {
  const vera = await otherPerson(playwright);
  await follow(vera.request, account!.username);
  await follow(page.request, vera.username);
  await page.goto('/messages');
  await newInstant(page).click();
  await choosePhoto(page);
  await inWindow(page, 'Send').click();

  await expect(sendWindow(page).getByRole('alert')).toHaveText('There is nobody in this group yet');
  await expect(photo(page)).toBeVisible();
  await group(page, 'Mutual follows').check();
  await expect(sendWindow(page).getByRole('alert')).toHaveCount(0);
  await inWindow(page, 'Send').click();
  await expect(sendWindow(page)).toHaveCount(0);
  expect(await waitingFor(vera.request)).toHaveLength(1);
});

test('[015-AC8] a file that does not suit has its reason', async ({ page }) => {
  await page.goto('/messages');
  await newInstant(page).click();
  await choosePhoto(page, 'notes.png', Buffer.from('not a photo'));
  await expect(sendWindow(page).getByRole('alert')).toHaveText('notes.png: only JPEG, PNG and WebP photos work');
  await expect(inWindow(page, 'Send')).toBeDisabled();
});

test('[015-AC8] when the answer was lost, the photo stays and a repeat makes no second Instant', async ({ page, account, playwright }) => {
  const boris = await otherPerson(playwright);
  await follow(boris.request, account!.username);
  await addFriend(page.request, boris.username);
  const lose = async (route: Route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    await serverError(route);
  };
  await page.route(sending, lose);
  await page.goto('/messages');
  await newInstant(page).click();
  await choosePhoto(page);
  await inWindow(page, 'Send').click();
  await expect(sendWindow(page).getByRole('alert')).toHaveText(sendFailed);
  await expect(photo(page)).toBeVisible();

  await page.unroute(sending, lose);
  await inWindow(page, 'Send').click();
  await expect(sendWindow(page)).toHaveCount(0);
  expect((await waitingFor(boris.request))[0]!.instants).toHaveLength(1);
});

test('[015-AC15] too many in an hour are explained', async ({ page }) => {
  await page.route(sending, (route) =>
    route.request().method() === 'POST' ? route.fulfill({ status: 429, json: { code: 'too_many_requests' } }) : route.continue(),
  );
  await page.goto('/messages');
  await newInstant(page).click();
  await choosePhoto(page);
  await inWindow(page, 'Send').click();
  await expect(sendWindow(page).getByRole('alert')).toHaveText(tooMany);
});

test('[015-AC14] a guest is asked to log in', async ({ page, context, account }) => {
  await context.clearCookies();
  const path = `/${account!.username}/close-friends`;
  await page.goto(path);
  await expect(page).toHaveURL(`${webUrl}/login?next=${encodeURIComponent(path)}`);
});
