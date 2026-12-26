import { createAccount, expect, filesUrl, test, webUrl, type Page } from './fixtures';
import { picture, type Picture } from './create-window';
import { blue, green, png, red } from './pictures';
import { sleepingServer, wakingText } from './sleeping-server';
import { save, saved } from './settings';

const seconds = 1000;
const avatarRequest = '**/api/avatar';

const content = (page: Page) => page.getByRole('main');
const inProfile = (page: Page) => content(page).locator('header img');
const inForm = (page: Page) => content(page).locator('form img');
const change = (page: Page) => content(page).getByRole('button', { name: 'Change photo' });
const alert = (page: Page) => content(page).getByRole('alert');

// the avatar is next to a name that says whose it is, so it has no text of its own
const seen = (page: Page, img = inProfile(page)) =>
  expect.poll(() => img.evaluate((img: HTMLImageElement) => img.naturalWidth).catch(() => 0)).toBeGreaterThan(0);

// the colour in the middle of the photo that is shown
async function colour(page: Page, img = inProfile(page)) {
  await seen(page, img);
  const shot = `data:image/png;base64,${(await img.screenshot()).toString('base64')}`;
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const [r, g, b] = context.getImageData(image.width / 2, image.height / 2, 1, 1).data;
    return r! > g! && r! > b! ? 'red' : g! > b! ? 'green' : 'blue';
  }, shot);
}

// the old photo can be taken away while it is looked at: then look again
const turns = (page: Page, expected: string) => expect.poll(() => colour(page, inForm(page)).catch(() => null)).toBe(expected);

async function saveAvatar(page: Page, colours = [[red]]) {
  const res = await page.request.put(`${webUrl}/api/avatar`, { data: png(300, 300, colours), headers: { 'Content-Type': 'image/png' } });
  expect(res.status()).toBe(200);
}

async function openForm(page: Page) {
  await page.goto('/settings/profile');
  await expect(change(page)).toBeVisible();
}

async function choose(page: Page, chosen: Picture) {
  const chooser = page.waitForEvent('filechooser');
  await change(page).click();
  await (await chooser).setFiles(chosen);
}

test('[004-AC19] the photo is in the profile, in the lists, without it the placeholder', async ({ page, request, account }) => {
  const other = await createAccount(request);
  await page.request.put(`${webUrl}/api/profiles/${other.username}/follow`);
  await saveAvatar(page);

  await page.goto('/profile');
  expect(await colour(page)).toBe('red');

  await page.goto(`/${other.username}/followers`);
  await seen(page, content(page).getByRole('link', { name: account!.username, exact: true }).locator('img'));

  await page.goto(`/${other.username}`);
  await expect(content(page).getByRole('heading', { name: other.username })).toBeVisible();
  await expect(inProfile(page)).toHaveCount(0);
  await expect(content(page).locator('header svg')).toBeVisible();
});

test('[004-AC20] a chosen photo is seen at once and after a reload, the typed text stays', async ({ page }) => {
  await saveAvatar(page);
  await openForm(page);
  await page.getByLabel('Name', { exact: true }).fill('Anna');

  // the green middle of a wide photo is what stays
  await choose(page, picture('wide.png', png(900, 300, [[blue, green, blue]])));

  await turns(page, 'green');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Anna');
  await save(page);
  await expect(saved(page)).toBeVisible();
  await page.goto('/profile');
  await expect(content(page).getByText('Anna', { exact: true })).toBeVisible();
  expect(await colour(page)).toBe('green');

  await page.reload();
  expect(await colour(page)).toBe('green');
});

test('[004-AC21] a file that is not accepted says why, the old avatar stays, another one can be chosen', async ({ page }) => {
  await saveAvatar(page);
  await openForm(page);
  let sent = 0;
  await page.route(avatarRequest, (route) => {
    sent += 1;
    return route.fulfill({ status: 422, json: { code: 'photo_rejected', reason: 'broken', message: 'Photo rejected' } });
  });

  await choose(page, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a photo') });
  await expect(alert(page)).toHaveText('notes.txt: only JPEG, PNG and WebP photos work');
  expect(sent).toBe(0);

  await choose(page, picture('odd.png', png(300, 300)));
  await expect(alert(page)).toHaveText("odd.png: couldn't open the photo");
  expect(await colour(page, inForm(page))).toBe('red');

  await page.unroute(avatarRequest);
  await choose(page, picture('good.png', png(300, 300, [[green]])));
  await turns(page, 'green');
  await expect(alert(page)).toHaveCount(0);
});

test('[004-AC21] an avatar that was not sent can be sent again without choosing', async ({ page }) => {
  await saveAvatar(page);
  await openForm(page);
  await page.route(avatarRequest, (route) => route.fulfill({ status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } }));

  await choose(page, picture('good.png', png(300, 300, [[green]])));
  await expect(alert(page)).toContainText("Couldn't save. Try again.");
  expect(await colour(page, inForm(page))).toBe('red');

  await page.unroute(avatarRequest);
  await alert(page).getByRole('button', { name: 'Try again' }).click();
  await turns(page, 'green');
  await expect(alert(page)).toHaveCount(0);
});

test('[004-AC22] while it is sent no second one can be chosen', async ({ page }) => {
  await openForm(page);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route(avatarRequest, async (route) => {
    await held;
    await route.continue();
  });

  await choose(page, picture('good.png', png(300, 300)));
  await expect(content(page).getByRole('status', { name: 'Loading' })).toBeVisible();
  await expect(change(page)).toBeDisabled();
  // an answer to the text would bring the old avatar back
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();

  answer();
  await expect(change(page)).toBeEnabled();
  await seen(page, inForm(page));
});

test('[004-AC22] waking up is said, and the avatar is sent once', async ({ page }) => {
  await page.clock.install();
  await openForm(page);
  const server = await sleepingServer(page);
  await page.clock.fastForward(16 * 60 * seconds);

  await choose(page, picture('good.png', png(300, 300)));
  await expect.poll(() => server.count('GET /api/health')).toBe(1);
  await page.clock.fastForward(5 * seconds);
  await expect(content(page).getByText(wakingText)).toBeVisible();
  expect(server.count('PUT /api/avatar')).toBe(0);

  await server.wake();
  await seen(page, inForm(page));
  expect(server.count('PUT /api/avatar')).toBe(1);
});

test('[004-AC23] an expired link is asked for once, then the placeholder', async ({ page }) => {
  await saveAvatar(page);
  const storage = { asked: 0, refuses: 1 };
  await page.route(`${filesUrl}/**`, (route) => {
    storage.asked += 1;
    return storage.asked <= storage.refuses ? route.fulfill({ status: 403, body: 'AccessDenied' }) : route.continue();
  });

  await page.goto('/profile');
  await seen(page);
  expect(storage.asked).toBe(2);

  Object.assign(storage, { asked: 0, refuses: Infinity });
  await page.reload();
  await expect.poll(() => storage.asked).toBe(2);
  await expect(inProfile(page)).toHaveCount(0);
  await expect(change(page).locator('svg').first()).toBeVisible();
  await page.waitForTimeout(300);
  expect(storage.asked).toBe(2);
});
