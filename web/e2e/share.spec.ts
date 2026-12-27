import { newPerson, sendText, textsOf } from './chats';
import { lowContrast } from './contrast';
import { expect, password, prefer, test, webUrl, type Page } from './fixtures';
import { tabTo } from './keyboard';
import { publish } from './posts';
import { fakeReels, madeUpReel, shownReel } from './reels';
import { noteIn, openShare, personIn, searchIn, sendIn, sent, shareWindow } from './share';

const sending = '**/api/chats/with/*/messages';
const failed = "Couldn't send. Check your connection and try again.";
const lost = { status: 500, json: { code: 'internal', message: 'No' } };
const names = (n: number) => Array.from({ length: n }, (_, i) => `friend${i + 1}`);

// people who are not there: only for the look and the choice
async function fakeChats(page: Page, usernames: string[]) {
  const last = { own: false, kind: 'text', text: 'Hello', createdAt: new Date().toISOString() };
  const chats = usernames.map((username) => ({ username, name: '', avatar: null, unread: false, last }));
  await page.route(/\/api\/chats$/, (route) => route.fulfill({ json: { chats, next: null } }));
}

test('[039-AC1] the same window from a post, the feed and a Reel: the title in the middle, the cross at the left, four people in a row', async ({ page }) => {
  await fakeChats(page, names(9));
  const post = await publish(page.request);
  await openShare(page, post.id);

  await expect(personIn(page, 'friend9')).toBeVisible();
  const [frame, title, cross] = await Promise.all([
    shareWindow(page).boundingBox(),
    shareWindow(page).getByRole('heading', { name: 'Share' }).evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const { x, width } = range.getBoundingClientRect();
      return x + width / 2;
    }),
    shareWindow(page).getByRole('button', { name: 'Close' }).boundingBox(),
  ]);
  expect(Math.abs(title - (frame!.x + frame!.width / 2))).toBeLessThan(2);
  expect(cross!.x - frame!.x).toBeLessThan(24);
  const tops = await Promise.all(names(9).map(async (name) => Math.round((await personIn(page, name).boundingBox())!.y)));
  expect(new Set(tops.slice(0, 4)).size).toBe(1);
  expect(new Set(tops).size).toBe(3);
  await shareWindow(page).getByRole('button', { name: 'Close' }).click();
  await expect(shareWindow(page)).toHaveCount(0);

  await page.goto('/');
  await page.getByRole('main').getByRole('button', { name: 'Share', exact: true }).first().click();
  await expect(personIn(page, 'friend1')).toBeVisible();

  await fakeReels(page, [madeUpReel(1)]);
  await page.goto('/reels');
  await shownReel(page).getByRole('button', { name: 'Share', exact: true }).click();
  await expect(personIn(page, 'friend1')).toBeVisible();
});

test('[039-AC2] two people are chosen, one from the search, and each gets one message with the text', async ({ page, account, browser }) => {
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  await sendText(boris.request, account!.username);
  const post = await publish(page.request);
  await openShare(page, post.id);

  await expect(sendIn(page)).toHaveCount(0);
  await expect(noteIn(page)).toHaveCount(0);
  await personIn(page, boris.username).click();
  await expect(personIn(page, boris.username)).toHaveAttribute('aria-pressed', 'true');
  await personIn(page, boris.username).click();
  await expect(personIn(page, boris.username)).toHaveAttribute('aria-pressed', 'false');
  await expect(sendIn(page)).toHaveCount(0);

  await personIn(page, boris.username).click();
  await searchIn(page).fill(vera.username.slice(0, 8));
  await personIn(page, vera.username).click();
  // the one who is not on the screen any more is still named
  await expect(shareWindow(page).getByText(`To: ${boris.username}, ${vera.username}`)).toBeVisible();
  await noteIn(page).fill('a'.repeat(2201));
  await expect(shareWindow(page).getByText('No more than 2,200 characters')).toBeVisible();
  await expect(sendIn(page)).toBeDisabled();
  await noteIn(page).fill('look at this');
  await sendIn(page).click();
  await expect(sent(page)).toBeVisible();
  await expect(sendIn(page)).toHaveCount(0);

  expect(await textsOf(boris.request, account!.username)).toEqual(['Hello', 'look at this']);
  expect(await textsOf(vera.request, account!.username)).toEqual(['look at this']);
});

test('[039-AC2] no more than ten people at once', async ({ page }) => {
  await fakeChats(page, names(11));
  await openShare(page, (await publish(page.request)).id);

  for (const name of names(10)) await personIn(page, name).click();
  await expect(personIn(page, 'friend11')).toBeDisabled();
  await expect(shareWindow(page).getByText('Up to 10 people at once')).toBeVisible();
  await personIn(page, 'friend1').click();
  await expect(personIn(page, 'friend11')).toBeEnabled();
});

test('[039-AC3] only those who did not get it stay chosen, and nobody gets it twice', async ({ page, account, browser }) => {
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  for (const { request } of [boris, vera]) await sendText(request, account!.username);
  await openShare(page, (await publish(page.request)).id);

  // for Vera it is saved, but the answer is lost
  await page.route(sending, async (route) => {
    if (!route.request().url().includes(vera.username)) return route.fallback();
    await route.fetch();
    await route.fulfill(lost);
  });
  for (const { username } of [vera, boris]) await personIn(page, username).click();
  await noteIn(page).fill('look');
  await sendIn(page).click();

  await expect(shareWindow(page).getByRole('alert')).toContainText(failed);
  await expect(personIn(page, vera.username)).toHaveAttribute('aria-pressed', 'true');
  await expect(personIn(page, boris.username)).toHaveAttribute('aria-pressed', 'false');
  await expect(noteIn(page)).toHaveValue('look');
  await page.unroute(sending);
  await shareWindow(page).getByRole('button', { name: 'Try again' }).click();
  await expect(sent(page)).toBeVisible();
  for (const { request } of [boris, vera]) expect(await textsOf(request, account!.username)).toEqual(['Hello', 'look']);
});

test('[039-AC3] «Back» does not close the window while the post is on its way', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  await openShare(page, (await publish(page.request)).id);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  const asked = page.waitForRequest(sending);
  await page.route(sending, async (route) => {
    await held;
    await route.fallback();
  });
  await personIn(page, boris.username).click();
  await sendIn(page).click();
  await asked;

  const address = page.url();
  await page.evaluate(() => window.history.back());
  // the step back is reported a moment later
  await page.waitForTimeout(300);
  await expect(shareWindow(page)).toBeVisible();
  answer();
  await expect(sent(page)).toBeVisible();
  expect(await textsOf(boris.request, account!.username)).toHaveLength(2);
  await page.goBack();
  await expect(shareWindow(page)).toHaveCount(0);
  expect(page.url()).toBe(address);
});

test('[039-AC4] a post that is gone: «Post unavailable», nothing is sent', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  const post = await publish(page.request);
  await openShare(page, post.id);
  await personIn(page, boris.username).click();
  expect((await page.request.delete(`${webUrl}/api/posts/${post.id}`)).ok()).toBe(true);
  await sendIn(page).click();

  await expect(shareWindow(page).getByRole('alert')).toHaveText('Post unavailable');
  await expect(shareWindow(page).getByRole('button', { name: 'Try again' })).toHaveCount(0);
  expect(await textsOf(boris.request, account!.username)).toHaveLength(1);
});

test('[039-AC5] no chats, nobody found, an error of the list: it is said in the window, and the row below works', async ({ page }) => {
  const post = await publish(page.request);
  await openShare(page, post.id);
  const copyButton = shareWindow(page).getByRole('button', { name: 'Copy link', exact: true });
  await expect(copyButton).toBeEnabled();
  await expect(shareWindow(page).getByText('Chats will appear here when you send or receive a message')).toBeVisible();
  await searchIn(page).fill('nobody.has.this');
  await expect(shareWindow(page).getByText('No such username')).toBeVisible();
  await expect(copyButton).toBeEnabled();

  await page.route(/\/api\/chats$/, (route) => route.fulfill(lost));
  await openShare(page, post.id);
  await expect(shareWindow(page).getByText("Couldn't load. Check your connection and try again.")).toBeVisible();
  await expect(copyButton).toBeInViewport({ ratio: 1 });
  await page.unroute(/\/api\/chats$/);
  await shareWindow(page).getByRole('button', { name: 'Try again' }).click();
  await expect(shareWindow(page).getByRole('button', { name: 'Try again' })).toHaveCount(0);
});

test('[039-AC6] the link is copied, or shown when the browser refuses', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const post = await publish(page.request);
  await openShare(page, post.id);
  const copyButton = shareWindow(page).getByRole('button', { name: 'Copy link', exact: true });
  await copyButton.click();
  await expect(shareWindow(page).getByRole('status').filter({ hasText: 'Link copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${webUrl}/p/${post.id}`);

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'));
  });
  await copyButton.click();
  await expect(shareWindow(page).getByRole('alert')).toContainText("Couldn't copy the link.");
  await expect(shareWindow(page).getByRole('textbox', { name: 'Link' })).toHaveValue(`${webUrl}/p/${post.id}`);
});

test('[039-AC7] [039-AC8] an application opens in a new tab with the link alone', async ({ page, context, account }) => {
  const post = await publish(page.request, { caption: 'a secret evening' });
  await openShare(page, post.id);
  const link = encodeURIComponent(`${webUrl}/p/${post.id}`);
  const addresses = {
    Facebook: `https://www.facebook.com/sharer/sharer.php?u=${link}`,
    WhatsApp: `https://wa.me/?text=${link}`,
    Email: `mailto:?body=${link}`,
    Threads: `https://www.threads.com/intent/post?url=${link}`,
    X: `https://x.com/intent/post?url=${link}`,
  };
  await expect(shareWindow(page).getByRole('link')).toHaveCount(5);
  for (const [name, address] of Object.entries(addresses)) {
    await expect(shareWindow(page).getByRole('link', { name, exact: true })).toHaveAttribute('href', address);
  }

  // the sites of others are not asked in a test
  const asked: { url: string; referer?: string }[] = [];
  await context.route(/^https:\/\/(www\.facebook\.com|wa\.me|www\.threads\.com|x\.com)\//, async (route) => {
    asked.push({ url: route.request().url(), referer: (await route.request().allHeaders()).referer });
    await route.fulfill({ contentType: 'text/html', body: 'another site' });
  });
  for (const name of ['Facebook', 'WhatsApp', 'Threads', 'X']) {
    const opened = context.waitForEvent('page');
    await shareWindow(page).getByRole('link', { name, exact: true }).click();
    const tab = await opened;
    await expect(tab.getByText('another site')).toBeVisible();
    expect(await tab.evaluate(() => window.opener)).toBeNull();
    await tab.close();
  }
  expect(asked).toEqual([addresses.Facebook, addresses.WhatsApp, addresses.Threads, addresses.X].map((url) => ({ url, referer: undefined })));
  expect(JSON.stringify(asked)).not.toMatch(new RegExp(`${account!.username}|secret`));
  await expect(shareWindow(page)).toBeVisible();
});

test('[039-AC9] a guest who opens the link logs in and gets to the post', async ({ page, account, browser }) => {
  const post = await publish(page.request);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(`${webUrl}/p/${post.id}`);
  await guest.getByLabel('Username or email').fill(account!.username);
  await guest.getByLabel('Password', { exact: true }).fill(password);
  await guest.getByRole('button', { name: 'Log in' }).click();
  await expect(guest).toHaveURL(`${webUrl}/p/${post.id}`);
  await expect(guest.getByRole('main').getByRole('button', { name: 'Share', exact: true })).toBeVisible();
});

test('[039-AC10] «Add to your story» stands in the row and opens the window of a Story', async ({ page }) => {
  await openShare(page, (await publish(page.request)).id);
  await shareWindow(page).getByRole('button', { name: 'Add to your story' }).click();
  await expect(shareWindow(page)).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'New story' })).toBeVisible();
});

const words = {
  en: { share: 'Share', cross: 'Close', send: 'Send', copy: 'Copy link' },
  ru: { share: 'Поделиться', cross: 'Закрыть', send: 'Отправить', copy: 'Копировать ссылку' },
};

for (const [locale, theme] of [['en', 'dark'], ['ru', 'light']] as const) {
  test(`[039-AC11] the window fits, is readable and big enough for a finger (${locale}, ${theme})`, async ({ page }, info) => {
    const t = words[locale];
    await fakeChats(page, ['w'.repeat(30), ...names(12)]);
    const post = await publish(page.request);
    await prefer(page.request, { locale, theme });
    await page.goto(`/p/${post.id}`);
    await page.getByRole('main').getByRole('button', { name: t.share, exact: true }).click();
    const window = page.getByRole('dialog', { name: t.share, exact: true });
    const friend = window.getByRole('button', { name: 'friend1', exact: true });

    for (const step of ['people', 'text'] as const) {
      if (step === 'text') await friend.click();
      for (const width of [360, 375, 768, 1280, 1920]) {
        const screen = `${step} ${width}`;
        await page.setViewportSize({ width, height: 800 });
        await expect(friend).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth), screen).toBe(width);
        // only the row of applications moves sideways
        expect(await window.locator('fieldset').evaluate((people) => people.scrollWidth <= people.clientWidth), screen).toBe(true);
        await expect(window.getByRole('button', { name: step === 'text' ? t.send : t.copy, exact: true })).toBeInViewport({ ratio: 1 });
        await expect.poll(() => lowContrast(page), screen).toEqual([]);
        if (width === 375) {
          for (const button of await window.locator('button:visible, a:visible').all()) {
            const { width: w, height: h } = (await button.boundingBox())!;
            expect(Math.min(w, h), await button.innerText()).toBeGreaterThanOrEqual(44);
          }
        }
        if (width === 375 || width === 1280) await page.screenshot({ path: info.outputPath(`share-${step}-${theme}-${width}.png`) });
      }
    }
  });
}

test('[039-AC11] everything works from the keyboard, and the row shows the button that has the focus', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  await openShare(page, (await publish(page.request)).id);

  const last = shareWindow(page).getByRole('link', { name: 'X', exact: true });
  await tabTo(page, last, shareWindow(page));
  await expect(last).toBeInViewport({ ratio: 1 });
  await tabTo(page, personIn(page, boris.username), shareWindow(page));
  await page.keyboard.press('Space');
  await tabTo(page, noteIn(page), shareWindow(page));
  await page.keyboard.type('hi');
  await page.keyboard.press('Enter');
  await expect(sent(page)).toBeVisible();
  expect(await textsOf(boris.request, account!.username)).toEqual(['Hello', 'hi']);
  await page.keyboard.press('Escape');
  await expect(shareWindow(page)).toHaveCount(0);
});

test('[039-AC11] with a mouse the arrows move the row of applications', async ({ page }) => {
  await openShare(page, (await publish(page.request)).id);
  const last = shareWindow(page).getByRole('link', { name: 'X', exact: true });
  await expect(last).not.toBeInViewport({ ratio: 1 });
  await shareWindow(page).locator('button[data-side=right]').click();
  await expect(last).toBeInViewport({ ratio: 1 });
  await shareWindow(page).locator('button[data-side=left]').click();
  await expect(shareWindow(page).getByRole('button', { name: 'Copy link', exact: true })).toBeInViewport({ ratio: 1 });
});
