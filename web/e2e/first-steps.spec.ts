import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { createWindow } from './create-window';
import { publish } from './posts';
import { main, otherPerson } from './reactions';
import { save, saved } from './settings';

const steps = (page: Page) => main(page).getByRole('region', { name: 'Getting started' }).getByRole('listitem');
const step = (page: Page, name: string) => steps(page).filter({ hasText: name });

test('[032-AC19] the tabs of a profile are icons with names, my own has three', async ({ page, account, playwright }) => {
  const person = await otherPerson(playwright);
  const tabs = main(page).getByRole('link', { name: /^(Posts|Reposts|Saved)$/ });

  for (const [username, names] of [[account!.username, ['Posts', 'Reposts', 'Saved']], [person.username, ['Posts', 'Reposts']]] as const) {
    await page.goto(`/${username}`);
    await expect(tabs).toHaveCount(names.length);
    for (const [i, name] of names.entries()) {
      await expect(tabs.nth(i)).toHaveAccessibleName(name);
      await expect(tabs.nth(i)).toHaveText('');
      await expect(tabs.nth(i).locator('svg')).toBeVisible();
    }
  }
});

test('[032-AC20] a profile without posts has the first steps, and each opens what it names', async ({ page }) => {
  await page.goto('/profile');
  await expect(steps(page).getByRole('heading')).toHaveText(['Share photos', 'Complete your profile', 'Add a profile photo']);

  await step(page, 'Share photos').getByRole('button').click();
  await expect(createWindow(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(createWindow(page)).toHaveCount(0);

  for (const name of ['Complete your profile', 'Add a profile photo']) {
    await step(page, name).getByRole('link').click();
    await expect(page.getByRole('heading', { name: 'Edit profile' })).toBeVisible();
    await page.goBack();
  }
});

test('[032-AC20] a step that is done disappears, and with the first post all of them', async ({ page, account }) => {
  await page.goto('/profile');
  await step(page, 'Complete your profile').getByRole('link').click();
  await page.getByLabel('Name', { exact: true }).fill('Anna');
  await save(page);
  await expect(saved(page)).toBeVisible();
  await page.goBack();
  // a name without a bio is half of it
  await expect(steps(page)).toHaveCount(3);

  await step(page, 'Complete your profile').getByRole('link').click();
  await page.getByLabel('Bio').fill('By the sea');
  await save(page);
  await expect(saved(page)).toBeVisible();
  await page.goBack();
  await expect(steps(page).getByRole('heading')).toHaveText(['Share photos', 'Add a profile photo']);

  await publish(page.request);
  await page.goto(`/${account!.username}`);
  await expect(main(page).getByRole('link').filter({ has: page.getByRole('img') })).toHaveCount(1);
  await expect(steps(page)).toHaveCount(0);
});

test('[032-AC20] nobody else sees the steps of a profile', async ({ page, playwright }) => {
  const person = await otherPerson(playwright);
  await prefer(page.request, { locale: 'en' });

  await page.goto(`${webUrl}/${person.username}`);

  await expect(main(page).getByText('No posts yet')).toBeVisible();
  await expect(steps(page)).toHaveCount(0);
});
