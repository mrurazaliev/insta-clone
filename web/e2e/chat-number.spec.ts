import { markRead, messagesLink, newPerson, sendText, setHidden, withNumber } from './chats';
import { createAccount, expect, password, test, type Page } from './fixtures';

const soon = { timeout: 5000 };

// answers the question about news with what the test says, and counts it
async function fakeNews(page: Page, unread = 0) {
  const news = { unread, asked: 0, answer: 200 };
  await page.route('**/api/chats/news', async (route) => {
    news.asked += 1;
    if (news.answer === 0) return route.abort('connectionrefused');
    if (news.answer !== 200) return route.fulfill({ status: news.answer, json: { code: 'login_required', message: '' } });
    await route.fulfill({ json: { unread: news.unread, mark: news.unread } });
  });
  return news;
}

test('[009-AC50] the number of chats with new messages, on any page and by itself', async ({ page, account, browser }) => {
  const [boris, vera] = [await newPerson(browser), await newPerson(browser)];
  await page.goto('/explore');
  await expect(messagesLink(page)).toHaveAccessibleName('Messages');

  await sendText(boris.request, account!.username);
  const { number } = await sendText(boris.request, account!.username, 'and one more');
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(1), soon);
  await sendText(vera.request, account!.username);
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(2), soon);

  // read in another tab
  await markRead(page.request, boris.username, number);
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(1), soon);
  await page.getByRole('link', { name: 'Reels', exact: true }).click();
  await expect(page).toHaveURL('/reels');
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(1));
});

for (const width of [360, 900, 1400]) {
  test(`[009-AC50] «99+» fits into the menu at ${width} px, zero is not shown`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const news = await fakeNews(page, 120);
    await page.goto('/');

    const number = messagesLink(page).getByText('99+', { exact: true });
    await expect(number).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    news.unread = 0;
    await expect(messagesLink(page)).toHaveAccessibleName('Messages', soon);
    await expect(messagesLink(page).getByText(/\d/)).toHaveCount(0);
  });
}

test('[009-AC10] a hidden tab is silent and asks at once when it is shown again', async ({ page }) => {
  const news = await fakeNews(page, 1);
  await page.goto('/');
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(1));

  await setHidden(page, true);
  await page.waitForTimeout(500);
  const { asked } = news;
  news.unread = 2;
  await page.waitForTimeout(4000);
  expect(news.asked).toBe(asked);

  await setHidden(page, false);
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(2), { timeout: 1500 });
});

test('[009-AC10] the right number after the internet returns', async ({ page, context }) => {
  const news = await fakeNews(page, 1);
  await page.goto('/');
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(1));

  await context.setOffline(true);
  news.unread = 3;
  // what is known stays
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(1));
  await context.setOffline(false);
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(3), { timeout: 2000 });
});

test('[009-AC10] a server that is silent or fails shows no error, and the number comes back', async ({ page }) => {
  const news = await fakeNews(page, 1);
  await page.goto('/explore');
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(1));

  for (const answer of [0, 500, 401]) {
    news.answer = answer;
    const { asked } = news;
    await expect.poll(() => news.asked, { timeout: 8000 }).toBeGreaterThan(asked + 1);
    await expect(messagesLink(page)).toHaveAccessibleName(withNumber(1));
  }
  // nobody asked for it: no message, no login page
  await expect(page).toHaveURL('/explore');
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);

  news.answer = 200;
  news.unread = 2;
  await expect(messagesLink(page)).toHaveAccessibleName(withNumber(2), soon);
});

test.describe('without login', () => {
  test.use({ guest: true });

  test('[009-AC43] login first, then the same chat', async ({ page, playwright }) => {
    const { username } = await createAccount(await playwright.request.newContext());
    await page.goto('/messages/some.name');
    await expect(page).toHaveURL(`/login?next=${encodeURIComponent('/messages/some.name')}`);

    await page.getByLabel('Username or email').fill(username);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL('/messages/some.name');
  });
});
