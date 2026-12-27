import { newPerson, sendText } from './chats';
import { expect, test, type Page } from './fixtures';
import { addFriend, circle, follow, main, newInstant, sendInstant, viewer, waitingFor } from './instants';
import { otherPerson } from './reactions';

type Playwright = Parameters<typeof otherPerson>[0];

async function friend(page: Page, playwright: Playwright, username: string) {
  const person = await otherPerson(playwright);
  await follow(page.request, person.username);
  await addFriend(person.request, username);
  return person;
}
const box = async (page: Page, name: RegExp | string) => (await main(page).getByRole('button', { name, exact: true }).boundingBox())!;

test('[037-AC1] [037-AC4] the button stands in the lower corner of the column, above the menu of a phone', async ({ page }) => {
  await page.goto('/messages');
  await expect(newInstant(page)).toHaveCount(1);
  for (const [width, right, bottom] of [[1280, 72 + 360, 800], [768, 768, 800], [375, 375, 800 - 56]] as const) {
    await page.setViewportSize({ width, height: 800 });
    const { x, y, width: size, height } = await box(page, 'New Instant');
    expect(Math.abs(right - (x + size)), `${width} right`).toBeLessThan(width === 768 ? 100 : 30);
    expect(bottom - (y + height), `${width} bottom`).toBeGreaterThanOrEqual(0);
    expect(bottom - (y + height), `${width} bottom`).toBeLessThan(40);
    expect(height).toBeGreaterThanOrEqual(44);
  }
  await newInstant(page).click();
  await expect(page.getByRole('dialog', { name: 'New Instant' })).toBeVisible();
});

test('[037-AC2] [037-AC3] the stack of several authors: all in turn, and what was not opened stays', async ({ page, account, playwright }) => {
  const [anna, boris] = [await friend(page, playwright, account!.username), await friend(page, playwright, account!.username)];
  await sendInstant(anna.request);
  await sendInstant(boris.request);
  await sendInstant(boris.request);
  await page.goto('/messages');
  const names = (await waitingFor(page.request)).map(({ username }) => username);
  await expect(circle(page, names.join(', '), 3)).toBeVisible();
  await expect(newInstant(page)).toBeVisible();

  const total = { [anna.username]: 1, [boris.username]: 2 };
  await circle(page, names.join(', '), 3).click();
  for (let i = 0; i < total[names[0]!]!; i++) {
    await expect(viewer(page, names[0]!).getByRole('img', { name: /^Instant from/ })).toBeVisible();
    await page.getByRole('button', { name: 'Next Instant' }).click();
  }
  await expect(viewer(page, names[1]!).getByRole('img', { name: /^Instant from/ })).toBeVisible();
  await page.keyboard.press('Escape');
  const left = total[names[1]!]! - 1;
  if (left > 0) await expect(circle(page, names[1]!, left)).toBeVisible();
  else await expect(main(page).getByRole('button', { name: /^New Instants/ })).toHaveCount(0);
});

test('[037-AC4] the last chat can be scrolled above the corner; not among the requests, nor in a chat on a phone', async ({ page, account, browser }) => {
  const people = await Promise.all(Array.from({ length: 12 }, () => newPerson(browser)));
  for (const { request } of people) await sendText(request, account!.username);
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 600 });
    await page.goto('/messages');
    const last = main(page).getByRole('listitem').filter({ hasText: people[0]!.username });
    await last.scrollIntoViewIfNeeded();
    await last.hover();
    await page.mouse.wheel(0, 5000);
    await expect.poll(async () => {
      const row = (await last.boundingBox())!;
      return row.y + row.height <= (await box(page, 'New Instant')).y + 1;
    }, `${width}`).toBe(true);
  }
  await main(page).getByRole('listitem').filter({ hasText: people[0]!.username }).getByRole('link').click();
  await expect(page).toHaveURL(`/messages/${people[0]!.username}`);
  await expect(newInstant(page)).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await main(page).getByRole('button', { name: 'Requests' }).click();
  await expect(newInstant(page)).toHaveCount(0);
});
