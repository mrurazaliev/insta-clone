import { another, fails, makePrivate } from './private';
import { expect, prefer, test, webUrl, type Page } from './fixtures';
import { publish } from './posts';
import { publishReel } from './reels';
import { bars, inViewer, savedStories, viewer } from './stories';
import { clip } from './videos';

const sendWindow = (page: Page) => page.getByRole('dialog', { name: 'Share', exact: true });
const storyWindow = (page: Page) => page.getByRole('dialog', { name: 'New story' });
const share = (page: Page) => storyWindow(page).getByRole('button', { name: 'Share', exact: true });
const card = (page: Page, username: string) => viewer(page).getByRole('link', { name: `Open the post by ${username}` });

// from the page of the post to the window of the Story
async function addToStory(page: Page, post: string) {
  await page.goto(`/p/${post}`);
  await page.getByRole('main').getByRole('button', { name: 'Share', exact: true }).click();
  await sendWindow(page).getByRole('button', { name: 'Add to your story' }).click();
}

// a Story with a post, past the window
async function sharedBy(page: Page, post: string) {
  const res = await page.request.post(`${webUrl}/api/stories`, { data: { requestId: crypto.randomUUID(), post } });
  if (res.status() !== 201) throw new Error(`a Story was answered ${res.status()}`);
  return (await res.json()) as { id: string };
}

test('[011-AC1] [011-AC2] a post goes into one’s own Story, the ring appears', async ({ page, account, browser }) => {
  const anna = await another(browser);
  const { id } = await publish(anna.page.request);

  await addToStory(page, id);
  await expect(sendWindow(page)).toHaveCount(0);
  await expect(storyWindow(page).getByRole('img', { name: `Photo by ${anna.username}` })).toBeVisible();
  await expect(storyWindow(page).getByText(`@${anna.username}`)).toBeVisible();
  await share(page).click();

  await expect(storyWindow(page)).toHaveCount(0);
  expect(await savedStories(page.request, account!.username)).toHaveLength(1);
  // the window was closed together with its step in the history
  await expect(page).toHaveURL(`/p/${id}`);
  await page.goto('/');
  await page.getByRole('region', { name: 'Stories' }).getByRole('button', { name: 'Your story' }).click();
  await expect(card(page, anna.username)).toBeVisible();
});

test('[011-AC1] a video and a Reel are shown as their covers', async ({ page, browser }) => {
  const anna = await another(browser);
  const post = await publish(anna.page.request, { videos: [clip('tall.mp4')] });
  const reel = await publishReel(anna.page.request);

  for (const { id } of [post, reel]) {
    await addToStory(page, id);
    await expect(storyWindow(page).getByRole('img', { name: `Video by ${anna.username}` })).toBeVisible();
    await expect(storyWindow(page).locator('video')).toHaveCount(0);
  }
});

test('[011-AC3] a lost answer and a repeat make one Story', async ({ page, account, browser }) => {
  const anna = await another(browser);
  await addToStory(page, (await publish(anna.page.request)).id);
  await page.route('**/api/stories', (route) => route.fulfill(fails));
  await share(page).click();
  await expect(storyWindow(page).getByRole('alert')).toContainText("Couldn't send");
  expect(await savedStories(page.request, account!.username)).toHaveLength(0);

  // the server saves it, but the page does not hear about it
  await page.unroute('**/api/stories');
  await page.route('**/api/stories', async (route) => {
    await route.fetch();
    await route.abort();
  });
  const retry = storyWindow(page).getByRole('button', { name: 'Try again' });
  await retry.click();
  await expect(retry).toBeVisible();
  await page.unroute('**/api/stories');
  await retry.click();

  await expect(storyWindow(page)).toHaveCount(0);
  expect(await savedStories(page.request, account!.username)).toHaveLength(1);
});

test('[011-AC4] a post of a private account is not shared, and it is said why', async ({ page, account }) => {
  const { id } = await publish(page.request);
  await makePrivate(page);

  await addToStory(page, id);

  await expect(storyWindow(page).getByRole('alert')).toHaveText('Only posts from public accounts can be added to a story');
  await expect(share(page)).toHaveCount(0);
  expect(await savedStories(page.request, account!.username)).toHaveLength(0);
});

test('[011-AC5] a post that is deleted meanwhile is not shared', async ({ page, account, browser }) => {
  const anna = await another(browser);
  const { id } = await publish(anna.page.request);
  await addToStory(page, id);
  await expect(share(page)).toBeEnabled();
  await anna.page.request.delete(`${webUrl}/api/posts/${id}`);

  await share(page).click();

  await expect(storyWindow(page).getByRole('alert')).toHaveText('Post unavailable');
  await expect(share(page)).toHaveCount(0);
  expect(await savedStories(page.request, account!.username)).toHaveLength(0);
});

test('[011-AC6] [011-AC7] the post is seen for five seconds; a press on it opens its page, beside it turns over', async ({ page, browser }) => {
  const [anna, boris] = await Promise.all([another(browser), another(browser)]);
  const { id } = await publish(anna.page.request);
  for (let i = 0; i < 2; i++) await sharedBy(boris.page, id);

  await page.goto(`/stories/${boris.username}`);
  await expect(card(page, anna.username)).toContainText(`@${anna.username}`);
  await expect.poll(async () => (await bars(page))[0]).toBeGreaterThan(0.02);
  await inViewer(page, 'Pause').click();
  await expect(inViewer(page, 'Like')).toBeVisible();
  await expect(inViewer(page, 'Comments: 0')).toBeVisible();

  const box = (await viewer(page).locator('.aspect-9\\/16').boundingBox())!;
  await page.mouse.click(box.x + box.width - 8, box.y + box.height * 0.3);
  await expect.poll(async () => (await bars(page))[0]).toBe(1);
  await card(page, anna.username).click();

  await expect(page).toHaveURL(`/p/${id}`);
  await expect(viewer(page)).toHaveCount(0);
});

test('[011-AC8] in place of a deleted post stands «Post unavailable», the Story goes on', async ({ page, browser }) => {
  const [anna, boris] = await Promise.all([another(browser), another(browser)]);
  const [first, second] = [await publish(anna.page.request), await publish(anna.page.request)];
  const shared = await sharedBy(boris.page, first.id);
  await sharedBy(boris.page, second.id);
  await anna.page.request.delete(`${webUrl}/api/posts/${first.id}`);
  const seen = page.waitForRequest(`**/api/stories/${shared.id}/view`);

  await page.goto(`/stories/${boris.username}`);

  await expect(viewer(page).getByText('Post unavailable')).toBeVisible();
  await expect(card(page, anna.username)).toHaveCount(0);
  await seen;
  // by itself, after five seconds
  await expect(card(page, anna.username)).toBeVisible({ timeout: 8000 });
});

test('[011-AC10] the Story opens from a chat with the post in it', async ({ page, account, browser }) => {
  const [anna, boris] = await Promise.all([another(browser), another(browser)]);
  const { id: story } = await sharedBy(page, (await publish(anna.page.request)).id);
  const sent = await boris.page.request.post(`${webUrl}/api/chats/with/${account!.username}/messages`, {
    data: { requestId: crypto.randomUUID(), story, text: 'nice' },
  });
  expect(sent.status()).toBe(201);

  await page.goto(`/messages/${boris.username}`);
  await page.getByRole('main').getByRole('log').getByRole('button', { name: /story/i }).first().click();

  await expect(card(page, anna.username)).toBeVisible();
});

const widths = [360, 414, 767, 768, 1024, 1280, 1920];
const words = {
  en: { send: 'Share', add: 'Add to your story', window: 'New story', share: 'Share', open: /^Open the post by/, gone: 'Post unavailable' },
  ru: { send: 'Поделиться', add: 'Добавить в Story', window: 'Новая Story', share: 'Поделиться', open: /^Открыть публикацию/, gone: 'Публикация недоступна' },
};

for (const [locale, theme] of [['en', 'dark'], ['ru', 'light']] as const) {
  test(`[011-AC14] the window and the viewer in every width (${locale}, ${theme})`, async ({ page, browser }, info) => {
    const t = words[locale];
    const [anna, boris] = await Promise.all([another(browser), another(browser)]);
    const [first, second] = [await publish(anna.page.request, { shape: 'portrait' }), await publish(anna.page.request)];
    for (const { id } of [first, second]) await sharedBy(boris.page, id);
    await prefer(page.request, { locale, theme });

    const look = async (name: string, box: string) => {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        const [wide, outside] = await page.evaluate((selector) => {
          const frame = document.querySelector(`[role=dialog] .aspect-9\\/16`)!.getBoundingClientRect();
          const { left, right, top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
          const { scrollWidth, clientWidth } = document.documentElement;
          return [scrollWidth - clientWidth, left < frame.left || right > frame.right || top < frame.top || bottom > frame.bottom];
        }, box);
        expect([wide, outside], `${name} ${width}px`).toEqual([0, false]);
        if (width === 360 || width === 1280) await page.screenshot({ path: info.outputPath(`${name}-${width}.png`), animations: 'disabled' });
      }
    };

    await page.goto(`/p/${first.id}`);
    await page.getByRole('main').getByRole('button', { name: t.send, exact: true }).click();
    // with the keyboard alone
    await page.getByRole('button', { name: t.add }).focus();
    await page.keyboard.press('Enter');
    const window = page.getByRole('dialog', { name: t.window });
    await expect(window.getByRole('img')).toBeVisible();
    await expect(window.getByRole('button', { name: t.share, exact: true })).toBeEnabled();
    await look('window', '[role=dialog] [data-post]');
    await page.keyboard.press('Escape');
    await expect(window).toHaveCount(0);

    await anna.page.request.delete(`${webUrl}/api/posts/${second.id}`);
    await page.goto(`/stories/${boris.username}`);
    const link = page.getByRole('dialog').getByRole('link', { name: t.open });
    await expect(link).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: locale === 'en' ? 'Pause' : 'Пауза' }).click();
    await look('viewer', '[role=dialog] [data-post]');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('dialog').getByText(t.gone)).toBeVisible();
    await look('gone', '[role=dialog] [data-post=gone]');

    await page.keyboard.press('ArrowLeft');
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(`/p/${first.id}`);
  });
}
