import { expect, test, type Page } from './fixtures';
import { sections } from './sections';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const link = (page: Page, name: string) => menu(page).getByRole('link', { name, exact: true });

test('[001-AC1] every section leads to all seven sections', async ({ page }) => {
  // 49 page loads, each with a check of the session
  test.setTimeout(90_000);
  for (const from of sections) {
    for (const to of sections) {
      await page.goto(from.path);
      await link(page, to.en).click();
      await expect(page).toHaveURL(to.path);
    }
  }
});

test('[001-AC2] the browser tab says «Insta Clone» in every section', async ({ page }) => {
  for (const section of sections) {
    await page.goto(section.path);
    await expect(page).toHaveTitle('Insta Clone');
  }
});

test('[001-AC3] the open section, and only it, is marked in the menu', async ({ page }) => {
  await page.goto('/');

  for (const section of sections) {
    await link(page, section.en).click();
    await expect(page).toHaveURL(section.path);

    const marked = menu(page).locator('[aria-current="page"]');
    await expect(marked).toHaveCount(1);
    await expect(marked).toHaveAccessibleName(section.en);
  }
});
