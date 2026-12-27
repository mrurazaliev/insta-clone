import { createAccount, expect, prefer, test, webUrl, type Page } from './fixtures';
import { another, fails, follow, makePrivate } from './private';
import { field, messages, send, sendText } from './chats';
import { fakeFeed, madeUpPosts, publish } from './posts';

const content = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => content(page).getByRole('button', { name, exact: true });
const question = (page: Page) => page.getByRole('alertdialog');
const closedText = (page: Page) => content(page).getByText('This account is private');

test('[008-AC1] [035-AC11] the switch in the settings closes the account at once, opening it is asked about', async ({ page }) => {
  const isPrivate = async () => (await (await page.request.get(`${webUrl}/api/profiles`)).json()).isPrivate;
  const toggle = page.getByRole('switch', { name: 'Private account' });
  await page.goto('/settings/privacy');

  await expect(toggle).not.toBeChecked();
  await expect(toggle).toHaveAccessibleDescription(/^Only followers you approve/);
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect.poll(isPrivate).toBe(true);
  await expect(toggle).toBeChecked();
  await expect(toggle).toBeFocused();

  await toggle.click();
  await expect(question(page)).toContainText('Make the account public?');
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(toggle).toBeChecked();
  expect(await isPrivate()).toBe(true);

  await toggle.click();
  await question(page).getByRole('button', { name: 'Make public' }).click();
  await expect.poll(isPrivate).toBe(false);
  await expect(toggle).not.toBeChecked();
});

test('[008-AC1] [035-AC11] when saving fails, the switch goes back and says so', async ({ page }) => {
  await page.goto('/settings/privacy');
  await page.route('**/api/profiles', (route) => (route.request().method() === 'PATCH' ? route.fulfill(fails) : route.continue()));

  await page.getByRole('switch').click();

  await expect(content(page).getByRole('alert')).toHaveText("Couldn't save. Try again.");
  await expect(page.getByRole('switch')).not.toBeChecked();
});

test('[008-AC12] a stranger sees who it is, the numbers and that the account is private', async ({ page, browser }) => {
  const owner = await another(browser);
  await makePrivate(owner.page);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));

  for (const [locale, title, text, posts] of [
    ['en', 'This account is private', 'Follow to see posts and stories.', '0 posts'],
    ['ru', 'Это закрытый аккаунт', 'Подпишитесь, чтобы видеть публикации и Stories.', '0 публикаций'],
  ] as const) {
    await prefer(page.request, { locale });
    await page.goto(`/${owner.username}`);
    await expect(content(page).getByRole('heading', { name: title })).toBeVisible();
    await expect(content(page).getByText(text)).toBeVisible();
    await expect(content(page).getByText(posts)).toBeVisible();
    // the numbers lead nowhere: the lists are closed
    await expect(content(page).getByRole('link', { name: /follow|подпис/i })).toHaveCount(0);
  }
  expect(asked.filter((path) => /\/(posts|followers|following)$/.test(path))).toEqual([]);

  // the address of a list says the same
  await prefer(page.request, { locale: 'en' });
  await page.goto(`/${owner.username}/followers`);
  await expect(closedText(page)).toBeVisible();
});

test('[008-AC4] [008-AC5] «Follow» sends a request, and pressing it again takes it back', async ({ page, browser }) => {
  const owner = await another(browser);
  await makePrivate(owner.page);
  await page.goto(`/${owner.username}`);

  await button(page, 'Follow').click();
  await expect(button(page, 'Requested')).toBeVisible();
  await expect(content(page).getByText('0 followers')).toBeVisible();
  await page.reload();
  await button(page, 'Requested').click();

  await expect(button(page, 'Follow')).toBeVisible();
  await expect(question(page)).toBeHidden();
});

test('[008-AC6] leaving a private account is asked about, then everything closes', async ({ page, browser, account }) => {
  const owner = await another(browser);
  await makePrivate(owner.page);
  await follow(page, owner.username);
  await owner.page.request.put(`${webUrl}/api/follow-requests/${account!.username}`);
  await page.goto(`/${owner.username}`);
  await expect(content(page).getByText('No posts yet')).toBeVisible();

  await button(page, 'Unfollow').click();
  await expect(question(page)).toContainText(`Unfollow ${owner.username}? You will need approval to follow again.`);
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(button(page, 'Unfollow')).toBeFocused();

  await button(page, 'Unfollow').click();
  await question(page).getByRole('button', { name: 'Unfollow' }).click();
  await expect(closedText(page)).toBeVisible();
  await expect(button(page, 'Follow')).toBeVisible();
});

test('[008-AC6] leaving an open account is not asked about', async ({ page, request }) => {
  const other = await createAccount(request);
  await follow(page, other.username);
  await page.goto(`/${other.username}`);

  await button(page, 'Unfollow').click();

  await expect(button(page, 'Follow')).toBeVisible();
});

test('[008-AC18] a request can be sent from the recommendations', async ({ page, browser }) => {
  const owner = await another(browser);
  await makePrivate(owner.page);
  await fakeFeed(page, madeUpPosts(1));
  await page.route('**/api/recommendations', (route) => route.fulfill({ json: { people: [{ username: owner.username, name: '', avatar: null }] } }));
  await page.goto('/');
  const row = page.getByRole('region', { name: 'Recommended for you' }).getByRole('listitem');

  await row.getByRole('button', { name: 'Follow' }).click();
  await row.getByRole('button', { name: 'Requested' }).click();

  await expect(row.getByRole('button', { name: 'Follow' })).toBeVisible();
});

test('[008-AC20] the button waits for the answer and says when the request was not sent', async ({ page, browser }) => {
  const owner = await another(browser);
  await makePrivate(owner.page);
  await page.goto(`/${owner.username}`);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/api/profiles/*/follow', async (route) => {
    await held;
    await route.fulfill(fails);
  });

  await button(page, 'Follow').click();
  await expect(button(page, 'Follow')).toBeDisabled();
  answer();

  await expect(content(page).getByRole('alert')).toHaveText("Couldn't save. Try again.");
  await expect(button(page, 'Follow')).toBeEnabled();
});

const waitForReply = 'You have already written to this person. Wait for a reply.';

test('[008-AC22] the second message to a private account stays in the field until the answer', async ({ page, account, browser }) => {
  const owner = await another(browser);
  await makePrivate(owner.page);
  await page.goto(`/messages/${owner.username}`);
  await field(page).fill('one');
  await send(page).click();
  await expect(messages(page)).toHaveCount(1);

  await field(page).fill('two');
  await send(page).click();

  await expect(content(page).getByRole('alert')).toHaveText(waitForReply);
  await expect(field(page)).toHaveValue('two');
  await expect(messages(page)).toHaveCount(1);

  await sendText(owner.page.request, account!.username, 'an answer');
  await send(page).click();
  await expect(messages(page)).toHaveCount(3);
  await expect(content(page).getByRole('alert')).toHaveCount(0);
});

test('[008-AC22] a post is not sent there after a message, and nothing offers to try again', async ({ page, browser }) => {
  const owner = await another(browser);
  await makePrivate(owner.page);
  await sendText(page.request, owner.username);
  const post = await publish(page.request);
  await page.goto(`/p/${post.id}`);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const sendWindow = page.getByRole('dialog', { name: 'Share', exact: true });

  await sendWindow.getByRole('button', { name: new RegExp(`^${owner.username}`) }).click();
  await sendWindow.getByRole('button', { name: 'Send', exact: true }).click();

  await expect(sendWindow.getByRole('alert')).toHaveText(waitForReply);
  await expect(sendWindow.getByRole('button', { name: 'Try again' })).toHaveCount(0);
});
