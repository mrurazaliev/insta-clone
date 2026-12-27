import { field, newPerson } from './chats';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { editProfile, saved } from './settings';

const myProfile = '**/api/profiles';
const content = (page: Page) => page.getByRole('main');

const save = (page: Page, name: string, bio: string) =>
  page.request.patch(`${webUrl}/api/profiles`, { data: { name, bio } });

test('[004-AC1] my profile shows username, name and bio', async ({ page, account }) => {
  await save(page, 'Anna', 'Hello\nworld');

  await page.goto('/profile');

  await expect(content(page).getByRole('heading', { name: account!.username })).toBeVisible();
  await expect(content(page).getByText('Anna', { exact: true })).toBeVisible();
  await expect(content(page).getByText('Hello world', { exact: true })).toBeVisible();
});

test('[004-AC4] without posts the number is 0 and the empty text is shown', async ({ page }) => {
  for (const [locale, label, text] of [
    ['en', '0 posts', 'Your posts will appear here. Meanwhile, find people to follow.'],
    ['ru', '0 публикаций', 'Здесь появятся ваши публикации. Пока найдите людей, на которых хотите подписаться.'],
  ] as const) {
    await prefer(page.request, { locale });
    await page.goto('/profile');

    await expect(content(page).getByText(label, { exact: true })).toBeVisible();
    await expect(content(page).getByText(text, { exact: true })).toBeVisible();
  }
});

test('[004-AC8] HTML in the name and bio is shown as text', async ({ page }) => {
  await save(page, '<b>Anna</b>', '<script>alert(1)</script>');

  await page.goto('/profile');

  await expect(content(page).getByText('<b>Anna</b>', { exact: true })).toBeVisible();
  await expect(content(page).getByText('<script>alert(1)</script>', { exact: true })).toBeVisible();
});

test('[004-AC12] a placeholder while waiting, then an error, then «Try again» loads the profile', async ({ page, account }) => {
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route(myProfile, async (route) => {
    await held;
    await route.fulfill({ status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } });
  });
  await page.goto('/profile');
  // the opening screen stands over the first page until the answer comes (CR-023)
  await expect(page.locator('.splash')).toBeVisible();

  answer();
  await expect(content(page).getByText("Couldn't load. Check your connection and try again.")).toBeVisible();

  await page.unroute(myProfile);
  await content(page).getByRole('button', { name: 'Try again' }).click();
  await expect(content(page).getByRole('heading', { name: account!.username })).toBeVisible();
});
async function edit(page: Page, name: string, bio: string) {
  await page.goto('/profile');
  await editProfile(page).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Bio', { exact: true }).fill(bio);
  await page.getByRole('button', { name: 'Save' }).click();
}

test('[004-AC5] the new name and bio are seen at once and after a reload', async ({ page, account }) => {
  await edit(page, 'Anna', 'Hello');
  await expect(saved(page)).toBeVisible();
  await page.goBack();
  await expect(content(page).getByRole('heading', { name: account!.username })).toBeVisible();
  await expect(content(page).getByText('Anna', { exact: true })).toBeVisible();
  await expect(content(page).getByText('Hello', { exact: true })).toBeVisible();

  await page.reload();
  await expect(content(page).getByText('Anna', { exact: true })).toBeVisible();
});

test('[004-AC6] a text that is too long is said under its field', async ({ page }) => {
  await edit(page, 'a'.repeat(65), 'b'.repeat(151));

  await expect(page.getByLabel('Name', { exact: true })).toHaveAccessibleDescription('No more than 64 characters');
  await expect(page.getByLabel('Bio', { exact: true })).toHaveAccessibleDescription('No more than 150 characters');
});

test('[004-AC6] after an error the text stays and can be sent again', async ({ page }) => {
  await page.route(myProfile, (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({ status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } })
      : route.continue(),
  );
  await edit(page, 'Anna', 'Hello');
  await expect(page.getByText("Couldn't save. Try again.")).toBeVisible();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Anna');
  await expect(page.getByLabel('Bio', { exact: true })).toHaveValue('Hello');

  await page.unroute(myProfile);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(saved(page)).toBeVisible();
});

test('[009-AC1] «Message» in the profile of another person opens the chat, my own profile has none', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const write = (name: string) => content(page).getByRole('link', { name, exact: true });

  await page.goto(`/${boris.username}`);
  await write('Message').click();
  await expect(page).toHaveURL(`${webUrl}/messages/${boris.username}`);
  await expect(field(page)).toBeVisible();

  for (const path of ['/profile', `/${account!.username}`]) {
    await page.goto(path);
    await expect(editProfile(page)).toBeVisible();
    await expect(write('Message')).toHaveCount(0);
  }

  // the longest pair of buttons fits the narrowest screen
  await prefer(page.request, { locale: 'ru' });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/${boris.username}`);
  await expect(write('Написать')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});
