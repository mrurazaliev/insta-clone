import { field, messages, newPerson, send, textsOf } from './chats';
import { expect, test, webUrl, type APIRequestContext, type Page } from './fixtures';
import { ofWeight, png } from './pictures';
import { sleepingServer, wakingText } from './sleeping-server';

const seconds = 1000;
const failed = "Couldn't send. Check your connection and try again.";
const sending = '**/api/chats/with/*/messages';

const content = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => content(page).getByRole('button', { name, exact: true });
const chosen = (page: Page) => content(page).getByRole('img', { name: 'Photo', exact: true });
const pictures = (page: Page) => messages(page).getByRole('img');

const open = async (page: Page, username: string) => {
  await page.goto(`/messages/${username}`);
  await expect(field(page)).toBeVisible();
};

const choose = (page: Page, name = 'sea.png', buffer = png(60, 40)) =>
  content(page).locator('input[type="file"]').first().setInputFiles({ name, mimeType: 'image/png', buffer });

const kindsOf = async (request: APIRequestContext, name: string) => {
  const res = await request.get(`${webUrl}/api/chats/with/${name}`);
  return ((await res.json()) as { messages: { kind: string }[] }).messages.map(({ kind }) => kind);
};

// how wide a loaded picture is for each pixel of its height
const shapeOf = async (page: Page, i: number) => {
  const picture = pictures(page).nth(i);
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  return picture.evaluate((img: HTMLImageElement) => [img.clientWidth / img.clientHeight, img.naturalWidth / img.naturalHeight]);
};

test('[009-AC51] a chosen photo is shown, replaced and removed; the other person sees nothing', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);
  await expect(send(page)).toBeDisabled();

  await choose(page);
  await expect(chosen(page)).toBeVisible();
  await expect(send(page)).toBeEnabled();
  const first = await chosen(page).getAttribute('src');

  await choose(page, 'wood.png', png(40, 60));
  await expect(chosen(page)).toHaveCount(1);
  await expect(chosen(page)).not.toHaveAttribute('src', first!);
  expect(await kindsOf(boris.request, account!.username)).toEqual([]);

  await button(page, 'Remove photo').click();
  await expect(chosen(page)).toHaveCount(0);
  await expect(send(page)).toBeDisabled();
});

test('[009-AC23] a tall and a wide photo are whole at both, with the typed text in the same message', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);
  for (const [i, size] of ([[30, 300], [900, 60]] as const).entries()) {
    await choose(page, 'sea.png', png(size[0], size[1]));
    await field(page).fill(`from the sea ${i}`);
    await send(page).click();
    await expect(messages(page)).toHaveCount(i + 1);
    await expect(chosen(page)).toHaveCount(0);
    await expect(field(page)).toHaveValue('');
    await expect(pictures(page).last()).toBeInViewport();
  }

  const his = await boris.context.newPage();
  await his.goto(`/messages/${account!.username}`);
  for (const reader of [page, his]) {
    await expect(messages(reader)).toHaveCount(2);
    for (const i of [0, 1]) {
      await expect(messages(reader).nth(i)).toContainText(`from the sea ${i}`);
      const [shown, real] = await shapeOf(reader, i);
      expect(Math.abs(shown! / real! - 1)).toBeLessThan(0.1);
    }
  }
  await expect(pictures(his).first()).toHaveAccessibleName(`Photo from ${account!.username}`);
});

test('[009-AC23] a text changed after a lost answer stays in the field, and there is no second message', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.route('**/api/chats/news', (route) => route.abort());
  await open(page, boris.username);
  await page.route(sending, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await choose(page);
  await field(page).fill('first');
  await send(page).click();
  await expect(content(page).getByRole('alert')).toHaveText(failed);
  await expect(field(page)).toHaveValue('first');

  await page.unroute(sending);
  await field(page).fill('second');
  await send(page).click();
  await expect(messages(page)).toHaveCount(1);
  await expect(messages(page)).toContainText('first');
  await expect(chosen(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue('second');
  expect(await textsOf(page.request, boris.username)).toEqual(['first']);
});

const unsuitable = [
  ['notes.png', Buffer.from('not a photo at all'), 'notes.png: only JPEG, PNG and WebP photos work'],
  ['heavy.png', ofWeight(png(60, 40), 10 * 1024 * 1024 + 1), 'heavy.png: the photo is over 10 MB'],
  ['cut.png', png(60, 40).subarray(0, 40), "cut.png: couldn't open the photo"],
] as const;

test('[009-AC24] a file that does not suit is named with the reason', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);

  for (const [name, buffer, reason] of unsuitable) {
    await choose(page, name, buffer);
    await expect(content(page).getByRole('alert')).toHaveText(reason);
    await expect(chosen(page)).toHaveCount(0);
  }
  // what only the server has noticed
  await page.route('**/api/chat-photos', (route) => route.fulfill({ status: 400, json: { code: 'photo_rejected', reason: 'pixels' } }));
  await choose(page);
  await send(page).click();
  await expect(content(page).getByRole('alert')).toHaveText('sea.png: the photo is over 50 megapixels');
  await expect(chosen(page)).toHaveCount(0);

  await choose(page);
  await expect(content(page).getByRole('alert')).toHaveCount(0);
  expect(await kindsOf(boris.request, account!.username)).toEqual([]);
});

test('[009-AC16] [009-AC21] while a photo is sent it is shown, not sent twice, and leaving asks', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let sent = 0;
  await page.route('**/api/chat-photos', async (route) => {
    sent++;
    await held;
    await route.fallback();
  });
  const question = page.getByRole('alertdialog', { name: "Discard changes? If you leave, they won't be saved." });
  const leave = () => page.getByRole('navigation').getByRole('link', { name: 'Reels' }).click();

  await choose(page);
  await leave();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(chosen(page)).toBeVisible();

  await send(page).click();
  await expect(send(page)).toHaveAttribute('aria-busy', 'true');
  await expect(send(page)).toBeDisabled();
  await expect(button(page, 'Remove photo')).toBeDisabled();
  await expect(button(page, 'Choose photo')).toBeDisabled();
  await leave();
  await expect(question).toBeVisible();

  // it was sent while the question was open
  release();
  await expect(question).toHaveCount(0);
  await expect(messages(page)).toHaveCount(1);
  expect(sent).toBe(1);
  expect(await kindsOf(boris.request, account!.username)).toEqual(['photo']);
  await leave();
  await expect(page).toHaveURL('/reels');
});

test('[009-AC26] a photo that was not sent stays, and goes again without a second message', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  // the news is silent, so the message does not appear by itself
  await page.route('**/api/chats/news', (route) => route.abort());
  await open(page, boris.username);
  await page.route(sending, async (route) => {
    await route.fetch();
    await route.abort();
  });

  await choose(page);
  await send(page).click();
  await expect(content(page).getByRole('alert')).toHaveText(failed);
  await expect(chosen(page)).toBeVisible();

  await page.unroute(sending);
  await send(page).click();
  await expect(messages(page)).toHaveCount(1);
  await expect(chosen(page)).toHaveCount(0);
  await expect(content(page).getByRole('alert')).toHaveCount(0);
  expect(await kindsOf(boris.request, account!.username)).toEqual(['photo']);
});

test('[009-AC26] a lost answer: the photo appears in the chat, the error and the chosen one go away', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);
  await page.route(sending, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await choose(page);
  await send(page).click();

  await expect(messages(page)).toHaveCount(1, { timeout: 8000 });
  await expect(chosen(page)).toHaveCount(0);
  await expect(content(page).getByRole('alert')).toHaveCount(0);
});

test('[009-AC26] a photo the server has already thrown away is sent anew', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);
  await page.route(sending, (route) => route.fulfill({ status: 409, json: { code: 'files_missing' } }));
  await choose(page);
  await send(page).click();
  await expect(content(page).getByRole('alert')).toHaveText(failed);

  await page.unroute(sending);
  const again = page.waitForRequest('**/api/chat-photos');
  await send(page).click();
  await again;
  await expect(messages(page)).toHaveCount(1);
});

test('[009-AC27] an expired link is renewed once by itself, then by «Try again»', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);
  await choose(page);
  await send(page).click();
  await shapeOf(page, 0);

  let refused = Infinity;
  await page.route('**/files/**', (route) => (refused-- > 0 ? route.fulfill({ status: 403 }) : route.fallback()));
  let asked = 0;
  await page.route('**/api/messages/*', (route) => {
    asked++;
    return route.fallback();
  });

  await page.reload();
  await expect(messages(page)).toContainText("Couldn't load the photo");
  expect(asked).toBe(1);
  refused = 0;
  await messages(page).getByRole('button', { name: 'Try again' }).click();
  await shapeOf(page, 0);
  expect(asked).toBe(2);

  refused = 1;
  await page.reload();
  await shapeOf(page, 0);
  await expect(messages(page)).not.toContainText("Couldn't load the photo");
  expect(asked).toBe(3);
});

test('[009-AC19] a photo to a sleeping server is sent once when it wakes up', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.clock.install();
  await open(page, boris.username);
  await choose(page);
  await expect(chosen(page)).toBeVisible();
  const server = await sleepingServer(page);
  await page.clock.fastForward(16 * 60 * seconds);
  await send(page).click();
  await expect.poll(() => server.count('GET /api/health')).toBe(1);

  await page.clock.fastForward(5 * seconds);
  await expect(content(page).getByText(wakingText)).toBeVisible();
  expect(server.count('POST /api/chat-photos')).toBe(0);
  await server.wake();
  await expect(messages(page)).toHaveCount(1);
  expect(server.count('POST /api/chat-photos')).toBe(1);
  expect((await textsOf(page.request, boris.username)).length).toBe(1);
});
