import { allow, answer, button, connected, devicesOf, falseDevices, friendWithBrowser, incoming, loudness, openChat, picture, press, talk, time, watchDevices } from './calls';
import { messages, setHidden, withNumber } from './chats';
import { expect, test, webUrl, type Page } from './fixtures';

test.use({ launchOptions: falseDevices });
test.describe.configure({ timeout: 60_000 });

const soon = { timeout: 6000 };

test.beforeEach(async ({ page, context }) => {
  await allow(context);
  await watchDevices(page);
});

// two people who are talking
async function talking(page: Page, browser: Parameters<typeof friendWithBrowser>[0], me: string, kind: 'Call' | 'Video call' = 'Call') {
  const boris = await friendWithBrowser(browser, me);
  await openChat(page, boris.username);
  await press(page, kind);
  await answer(boris.page);
  await connected(page, boris.page);
  return boris;
}

test('[028-AC1] [028-AC2] [028-AC3] a call with a voice, from ringing to «Hang up»', async ({ page, account, browser }) => {
  const boris = await friendWithBrowser(browser, account!.username);
  await openChat(page, boris.username);
  await press(page, 'Call');
  await expect(talk(page).getByRole('status')).toHaveText('Calling…', soon);
  await expect(incoming(boris.page)).toHaveAccessibleName(`${account!.username} is calling you`, soon);
  await expect(incoming(boris.page).getByRole('button')).toHaveText(['Decline', 'Answer']);

  await answer(boris.page);
  await connected(page, boris.page);
  await expect(incoming(boris.page)).toHaveCount(0);
  for (const side of [page, boris.page]) expect(await loudness(side)).toBeGreaterThan(5);
  await expect(button(page, 'Turn camera off')).toHaveCount(0);
  const first = await time(page).textContent();
  await expect(time(page)).not.toHaveText(first!);

  await button(page, 'Hang up').click();
  await expect(talk(page)).toHaveCount(0);
  await expect(talk(boris.page).getByRole('status')).toHaveText('Call ended', soon);
  expect(await devicesOf(page)).toEqual(['audio ended']);
  await button(boris.page, 'Close').click();
  await expect(talk(boris.page)).toHaveCount(0);
  await expect(messages(page)).toHaveCount(1);
});

test('[028-AC1] [028-AC2] [028-AC9] a video call: both are seen, each can go dark and silent', async ({ page, account, browser }) => {
  const boris = await friendWithBrowser(browser, account!.username);
  await openChat(page, boris.username);
  await press(page, 'Video call');
  await expect(incoming(boris.page)).toHaveAccessibleName(`${account!.username}: video call`, soon);
  await answer(boris.page);
  await connected(page, boris.page);

  for (const side of [page, boris.page]) {
    await expect.poll(async () => (await picture(side)).moves).toBe(true);
    const [large, small] = await Promise.all([0, 1].map(async (i) => (await talk(side).locator('video').nth(i).boundingBox())!.width));
    expect(large!).toBeGreaterThan(small! * 3);
    expect(await loudness(side)).toBeGreaterThan(5);
  }

  await button(page, 'Turn camera off').click();
  await expect.poll(async () => (await picture(boris.page)).brightest).toBeLessThan(40);
  await button(page, 'Turn camera on').click();
  await expect.poll(async () => (await picture(boris.page)).moves).toBe(true);

  await button(page, 'Mute').click();
  await expect.poll(() => loudness(boris.page)).toBeLessThan(3);
  await button(page, 'Unmute').click();
  await expect.poll(() => loudness(boris.page)).toBeGreaterThan(5);

  await button(boris.page, 'Hang up').click();
  await expect(talk(page).getByRole('status')).toHaveText('Call ended', soon);
  expect(await devicesOf(page)).toEqual(['audio ended', 'video ended']);
});

test('[028-AC3] a closed tab ends the conversation', async ({ page, account, browser }) => {
  const boris = await talking(page, browser, account!.username);
  await boris.page.close({ runBeforeUnload: true });
  await expect(talk(page).getByRole('status')).toHaveText('Call ended', { timeout: 15_000 });
  expect(await devicesOf(page)).toEqual(['audio ended']);
});

test('[028-AC4] a declined call', async ({ page, account, browser }) => {
  const boris = await friendWithBrowser(browser, account!.username);
  await openChat(page, boris.username);
  await press(page, 'Call');
  await incoming(boris.page).getByRole('button', { name: 'Decline' }).click();
  await expect(incoming(boris.page)).toHaveCount(0);
  await expect(talk(page).getByRole('status')).toHaveText('Call declined', soon);
  // an answer with the news that was on its way does not bring it back
  await boris.page.waitForTimeout(3500);
  await expect(incoming(boris.page)).toHaveCount(0);
  await expect(messages(page)).toHaveCount(1);
});

test('[028-AC5] [028-AC15] a call that was cancelled is a missed one, in the chat and in «Notifications»', async ({ page, account, browser }) => {
  const boris = await friendWithBrowser(browser, account!.username, '/messages');
  await openChat(page, boris.username);
  await press(page, 'Video call');
  await expect(incoming(boris.page)).toBeVisible(soon);
  await button(page, 'Hang up').click();

  await expect(incoming(boris.page)).toHaveCount(0, soon);
  await expect(messages(page).last()).toContainText('Missed video call', soon);
  const chat = boris.page.getByRole('main').getByRole('link', { name: new RegExp(account!.username) });
  await expect(chat).toContainText('Missed video call', soon);
  await expect(boris.page.getByRole('link', { name: withNumber(1) })).toBeVisible(soon);

  await boris.page.goto('/notifications');
  const row = boris.page.getByRole('main').getByRole('listitem');
  await expect(row).toContainText(`${account!.username}: missed video call`);
  await row.getByRole('link', { name: 'missed video call' }).click();
  await expect(boris.page).toHaveURL(`/messages/${account!.username}`);
  await expect(messages(boris.page).last()).toContainText('Missed video call');
});

test('[028-AC5] nobody answers for 30 seconds', async ({ page, account, browser }) => {
  const boris = await friendWithBrowser(browser, account!.username);
  await openChat(page, boris.username);
  await press(page, 'Call');
  await expect(incoming(boris.page)).toBeVisible(soon);
  await page.waitForTimeout(20_000);
  await expect(incoming(boris.page)).toBeVisible();
  await expect(talk(page).getByRole('status')).toHaveText('No answer', { timeout: 15_000 });
  await expect(incoming(boris.page)).toHaveCount(0, soon);
  await expect(messages(page).last()).toContainText('Missed call', soon);
  await expect(messages(page)).toHaveCount(2);
});

test('[028-AC6] whoever talks is busy and sees nothing', async ({ page, account, browser }) => {
  const boris = await talking(page, browser, account!.username);
  const vera = await friendWithBrowser(browser, account!.username);
  await openChat(vera.page, account!.username);
  await press(vera.page, 'Call');
  await expect(talk(vera.page).getByRole('status')).toHaveText('Busy', soon);
  await page.waitForTimeout(3500);
  await expect(incoming(page)).toHaveCount(0);
  await expect(time(boris.page)).toBeVisible();
});

test('[028-AC6] two who call each other: the later one gets the first call', async ({ page, account, browser }) => {
  const boris = await friendWithBrowser(browser, account!.username);
  // boris learns about the call only by calling back
  await boris.page.route('**/api/chats/news', (route) => route.abort());
  await openChat(boris.page, account!.username);
  await openChat(page, boris.username);
  await press(page, 'Call');
  await expect(talk(page).getByRole('status')).toHaveText('Calling…', soon);
  await press(boris.page, 'Call');
  await expect(incoming(boris.page)).toBeVisible(soon);
  await expect(talk(boris.page)).toHaveCount(0);
  await answer(boris.page);
  await connected(page, boris.page);
});

test('[028-AC10] the conversation goes on, on other pages and on a hidden tab', async ({ page, account, browser }) => {
  const boris = await talking(page, browser, account!.username);
  await page.getByRole('navigation').getByRole('link', { name: 'Explore' }).click();
  await expect(page).toHaveURL('/explore');
  await setHidden(page, true);
  // longer than the server waits for a silent tab
  await page.waitForTimeout(18_000);
  await setHidden(page, false);
  await expect(time(page)).toBeVisible();
  expect(await loudness(boris.page)).toBeGreaterThan(5);
  expect(await loudness(page)).toBeGreaterThan(5);
});

test('[028-AC13] two tabs: answered in one, gone in the other', async ({ page, account, browser }) => {
  const boris = await friendWithBrowser(browser, account!.username);
  const second = await boris.context.newPage();
  await second.goto('/reels');
  await openChat(page, boris.username);
  await press(page, 'Call');
  await expect(incoming(boris.page)).toBeVisible(soon);
  await expect(incoming(second)).toBeVisible(soon);
  await answer(second);
  await expect(incoming(boris.page)).toHaveCount(0, { timeout: 5000 });
  await connected(page, second);
  await expect(talk(boris.page)).toHaveCount(0);
});

test('[028-AC11] no buttons before there is a chat', async ({ page, browser }) => {
  const stranger = await browser.newContext();
  const { createAccount } = await import('./fixtures');
  const { username } = await createAccount(stranger.request);
  await page.goto(`/messages/${username}`);
  await expect(page.getByText('No messages yet. Write the first one.')).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: /^(Call|Video call)$/ })).toHaveCount(0);
  const res = await page.request.post(`${webUrl}/api/calls`, { data: { username, video: false, offer: 'x' } });
  expect(res.status()).toBe(404);
});
