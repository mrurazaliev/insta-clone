import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { expect, filesUrl, test, webUrl } from './fixtures';
import { addComment, commentsPanel, openComments, openStill, viewersPanel } from './panels';
import { blue, png } from './pictures';
import { authors, fakeStories, newAuthor, own, publishStory, viewer } from './stories';

const link = (name: string) => `${filesUrl}/files/avatar-${name}?signature=1`;
const header = (page: Page) => viewer(page).locator('header');

// the photo has come and is on the screen
const expectPhoto = (place: Locator) => expect.poll(() => place.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth).catch(() => 0)).toBeGreaterThan(0);

async function sendAvatar(request: APIRequestContext) {
  const res = await request.put(`${webUrl}/api/avatar`, { data: png(300, 300, [[blue]]), headers: { 'Content-Type': 'image/png' } });
  expect(res.status()).toBe(200);
}

test.describe('[022-AC5] an avatar', () => {
  test('stands in the row, also in «Your story», and in the viewer', async ({ page }) => {
    const server = await fakeStories(page, { boris: 1 });
    server.row.avatars = { boris: link('boris') };
    server.row.ownAvatar = link('own');
    await page.goto('/');

    await expectPhoto(own(page));
    await expect(own(page).locator('img')).toHaveAttribute('src', link('own'));
    await expectPhoto(authors(page).first());

    await authors(page).first().click();
    await expectPhoto(header(page));
    await expect(header(page).locator('img')).toHaveAttribute('src', link('boris'));
  });

  test('of a real person stands at their comment and in the list of viewers', async ({ page, account, playwright }) => {
    const vera = await newAuthor(playwright, []);
    await sendAvatar(vera.request);
    const { id } = await publishStory(page.request);
    await vera.request.put(`${webUrl}/api/stories/${id}/view`);
    await addComment(vera.request, id, 'Hello');

    await openStill(page, account!.username);
    await openComments(page);
    await expectPhoto(commentsPanel(page).getByRole('listitem'));
    await page.keyboard.press('Escape');

    await viewer(page).getByRole('button', { name: 'Seen by 1' }).click();
    await expectPhoto(viewersPanel(page).getByRole('listitem'));
  });
});

test('[022-AC6] without an avatar, or when it does not load, the first letter stands there', async ({ page }) => {
  const server = await fakeStories(page, { boris: 1, vera: 1 });
  server.row.avatars = { boris: link('boris') };
  await page.route('**/files/avatar-*', (route) => route.fulfill({ status: 403 }));
  await page.route('**/api/profiles/boris', (route) => route.fulfill({ json: { avatar: link('boris') } }));
  await page.goto('/');

  for (const [i, letter] of ['B', 'V'].entries()) {
    const circle = authors(page).nth(i);
    await expect(circle.getByText(letter, { exact: true })).toBeVisible();
    await expect(circle.locator('img')).toHaveCount(0);
  }
  await authors(page).nth(1).click();
  await expect(header(page).getByText('V', { exact: true })).toBeVisible();
});
