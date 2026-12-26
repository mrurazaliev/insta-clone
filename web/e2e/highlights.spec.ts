import { chooseInMore, expect, password, signUp, test, webUrl, type Page } from './fixtures';
import { serverError } from './panels';
import { main } from './reactions';
import { publishStory } from './stories';

const loginButton = (page: Page) => page.getByRole('button', { name: 'Log in' });

async function makeFolder(page: Page, name: string) {
  const story = await publishStory(page.request);
  const res = await page.request.post(`${webUrl}/api/highlights`, { data: { name, stories: [story.id] } });
  if (res.status() !== 201) throw new Error(`a Highlight was answered ${res.status()}`);
  return { story, folder: (await res.json()) as { id: string; name: string } };
}

test('[016-AC17] [016-AC40] a guest sees the login, then the Highlight', async ({ page, context, account }) => {
  const { folder } = await makeFolder(page, 'Trip');
  await context.clearCookies();
  await page.goto(`/highlights/${folder.id}`);
  await expect(page).toHaveURL(`/login?next=${encodeURIComponent(`/highlights/${folder.id}`)}`);
  await expect(loginButton(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Trip' })).toHaveCount(0);
  expect(account).toBeTruthy();
});

test('[016-AC10] [016-AC23] a folder is named in a form with type submit', async ({ page }) => {
  await publishStory(page.request);
  await page.goto('/highlights');
  await main(page).getByRole('button', { name: 'Add', exact: true }).click();
  const form = page.getByRole('dialog').locator('form');
  await expect(form.getByRole('button', { name: 'Save', exact: true })).toHaveAttribute('type', 'submit');
  await form.getByLabel('Name').fill('Sea');
  await form.getByRole('checkbox').first().check();
  await expect(form.locator('img').first()).toBeVisible();
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(main(page).getByRole('link', { name: 'Sea' })).toBeVisible();

  await main(page).getByRole('link', { name: 'Sea' }).click();
  await main(page).getByRole('button', { name: 'Rename', exact: true }).click();
  const rename = page.getByRole('dialog').locator('form');
  await expect(rename.getByRole('button', { name: 'Rename', exact: true })).toHaveAttribute('type', 'submit');
  await rename.getByLabel('Name').fill('Lake');
  await rename.getByRole('button', { name: 'Rename', exact: true }).click();
  await expect(main(page).getByRole('heading', { name: 'Lake' })).toBeVisible();
});

test('[016-AC22] [040-AC4] the ready row is drawn from a folder and stands on the profile', async ({ page, account }) => {
  const { folder } = await makeFolder(page, 'Trip');
  await page.goto('/profile');
  await expect(main(page).getByRole('heading', { name: account!.username })).toBeVisible();
  await expect(main(page).getByRole('region', { name: 'Highlights' })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Trip' })).toBeVisible();
  await page.goto('/highlights');
  await expect(main(page).getByRole('region', { name: 'Highlights' })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Trip' })).toBeVisible();
  await page.goto(`/highlights/${folder.id}`);
  await expect(page).toHaveURL(`/highlights/${folder.id}`);
  await expect(main(page).getByRole('heading', { name: 'Trip' })).toBeVisible();
});

test('[040-AC3] own profile has «View archive», a foreign profile does not', async ({ page, context, account }) => {
  await page.goto('/profile');
  await main(page).getByRole('link', { name: 'View archive' }).click();
  await expect(page).toHaveURL('/archive');

  const owner = account!.username;
  await context.clearCookies();
  await signUp(context);
  await page.goto(`/${owner}`);
  await expect(main(page).getByRole('heading', { name: owner })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'View archive' })).toHaveCount(0);
});

test('[040-AC5] «Add» on the profile opens a new folder and the folder appears in the row', async ({ page }) => {
  await publishStory(page.request);
  await page.goto('/profile');
  await main(page).getByRole('button', { name: 'Add', exact: true }).click();
  const form = page.getByRole('dialog').locator('form');
  await form.getByLabel('Name').fill('Sea');
  await form.getByRole('checkbox').first().check();
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(main(page).getByRole('link', { name: 'Sea' })).toBeVisible();
});

test('[040-AC4] [040-AC6] a foreign profile shows Highlights when there are any, and hides the row when there are none', async ({
  page,
  context,
  account,
}) => {
  const owner = account!.username;
  await context.clearCookies();
  const other = await signUp(context);
  await page.goto(`/${owner}`);
  await expect(main(page).getByRole('heading', { name: owner })).toBeVisible();
  await expect(main(page).getByRole('region', { name: 'Highlights' })).toHaveCount(0);
  await expect(main(page).getByText('No highlights yet')).toHaveCount(0);

  await context.clearCookies();
  await page.request.post(`${webUrl}/api/auth/login`, { data: { login: owner, password } });
  await makeFolder(page, 'Trip');
  await context.clearCookies();
  await page.request.post(`${webUrl}/api/auth/login`, { data: { login: other.username, password } });
  await page.goto(`/${owner}`);
  await expect(main(page).getByRole('region', { name: 'Highlights' })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Trip' })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
});

test('[016-AC11] [016-AC12] [016-AC13] [016-AC15] stories can be added, taken out, and the folder deleted', async ({ page }) => {
  const first = await publishStory(page.request);
  const second = await publishStory(page.request);
  const created = await page.request.post(`${webUrl}/api/highlights`, { data: { name: 'Keep', stories: [first.id] } });
  const folder = (await created.json()) as { id: string };

  await page.goto(`/highlights/${folder.id}`);
  await main(page).getByRole('button', { name: 'Add', exact: true }).click();
  const add = page.getByRole('dialog').locator('form');
  await expect(add.getByRole('button', { name: 'Add', exact: true })).toHaveAttribute('type', 'submit');
  await add.getByRole('radio').first().check();
  await add.getByRole('button', { name: 'Add', exact: true }).click();
  expect(((await (await page.request.get(`${webUrl}/api/highlights/${folder.id}`)).json()) as { stories: { id: string }[] }).stories).toHaveLength(2);

  await main(page).locator('ul button').first().click();
  await expect(page.getByRole('dialog').locator('img').first()).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
  expect(((await (await page.request.get(`${webUrl}/api/highlights/${folder.id}`)).json()) as { stories: { id: string }[] }).stories.map(({ id }) => id)).toEqual([
    second.id,
  ]);

  await main(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('alertdialog', { name: 'Delete this highlight? Its Stories stay in the archive.' })).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  expect((await page.request.get(`${webUrl}/api/highlights/${folder.id}`)).status()).toBe(404);
  expect((await page.request.get(`${webUrl}/api/stories?author=${(await (await page.request.get(`${webUrl}/api/account`)).json()).username}`)).status()).toBe(200);
});

test('[016-AC16] a foreign folder names its owner and does not show the owner buttons', async ({ page, context, account }) => {
  const { folder } = await makeFolder(page, 'Trip');

  await context.clearCookies();
  await signUp(context);
  await page.goto(`/highlights/${folder.id}`);
  await expect(main(page).getByRole('heading', { name: 'Trip' })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Rename', exact: true })).toHaveCount(0);
  await main(page).locator('ul button').first().click();
  await expect(page.getByRole('dialog').getByRole('img', { name: `Photo by ${account!.username}` })).toBeVisible();
});

test('[016-AC24] Highlights texts are in Russian when that language is chosen', async ({ page }) => {
  const { folder } = await makeFolder(page, 'Trip');
  await page.goto(`/highlights/${folder.id}`);
  await chooseInMore(page, 'Русский');
  await expect(main(page).getByRole('button', { name: 'Переименовать', exact: true })).toBeVisible();
  await main(page).getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(page.getByRole('alertdialog', { name: 'Удалить папку? Stories останутся в архиве.' })).toBeVisible();
});

test('[016-AC25] a failed rename keeps the typed name and Try again is for loading', async ({ page }) => {
  const { folder } = await makeFolder(page, 'Trip');
  await page.goto(`/highlights/${folder.id}`);
  await page.route(`**/api/highlights/${folder.id}`, (route) => (route.request().method() === 'PATCH' ? serverError(route) : route.continue()));
  await main(page).getByRole('button', { name: 'Rename', exact: true }).click();
  const form = page.getByRole('dialog').locator('form');
  await form.getByLabel('Name').fill('Lake');
  await form.getByRole('button', { name: 'Rename', exact: true }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByLabel('Name')).toHaveValue('Lake');
});
