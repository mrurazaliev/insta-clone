import { createAccount, expect, password, test, type Page } from './fixtures';
import { publishStory } from './stories';

test.use({ guest: true });

const loginButton = (page: Page) => page.getByRole('button', { name: 'Log in' });

test('[010-AC98] a guest gets the same login for a real and an invented name, and the link after login', async ({ page, context }) => {
  const account = await createAccount(page.request);
  await publishStory(page.request);
  await context.clearCookies();

  const answers: string[] = [];
  for (const name of ['nobody.has.this.name', account.username]) {
    const link = `/stories/${name}`;
    const res = await page.request.get(link, { maxRedirects: 0 });
    expect([res.status(), res.headers().location]).toEqual([307, `/login?next=${encodeURIComponent(link)}`]);
    answers.push((await res.text()).replaceAll(name, ''));

    await page.goto(link);
    await expect(loginButton(page)).toBeVisible();
  }
  expect(answers[0]).toBe(answers[1]);

  await page.getByLabel('Username or email').fill(account.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await loginButton(page).click();

  await expect(page).toHaveURL(`/stories/${account.username}`);
});
