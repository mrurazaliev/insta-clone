import { expect, type Page } from './fixtures';

// the window «Share» of a post (039)
export const shareWindow = (page: Page) => page.getByRole('dialog', { name: 'Share', exact: true });
export const personIn = (page: Page, username: string) => shareWindow(page).getByRole('button', { name: username, exact: true });
export const searchIn = (page: Page) => shareWindow(page).getByRole('textbox', { name: 'Search' });
export const noteIn = (page: Page) => shareWindow(page).getByRole('textbox', { name: 'Message…' });
export const sendIn = (page: Page) => shareWindow(page).getByRole('button', { name: 'Send', exact: true });
export const sent = (page: Page) => shareWindow(page).getByRole('status').filter({ hasText: /^Sent$/ });

export async function openShare(page: Page, postId: string) {
  await page.goto(`/p/${postId}`);
  await page.getByRole('main').getByRole('button', { name: 'Share', exact: true }).click();
  await expect(shareWindow(page)).toBeVisible();
}
