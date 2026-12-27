import { expect, test, webUrl, type Page } from './fixtures';

const more = (page: Page) => page.getByRole('button', { name: 'More', exact: true });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Report a problem' });
const field = (page: Page) => dialog(page).getByRole('textbox', { name: 'Tell us what is not working' });
const send = (page: Page) => dialog(page).getByRole('button', { name: 'Send', exact: true });

async function openReport(page: Page) {
  await page.goto('/');
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Report a problem' }).click();
  await expect(dialog(page)).toBeVisible();
  await expect(page.getByRole('menu')).toHaveCount(0);
}

const sendProblem = (page: Page, text: string) => page.request.post(`${webUrl}/api/problems`, { data: { requestId: crypto.randomUUID(), text } });

test('[040-AC10] a problem is sent with the button, saved once, and the person is told', async ({ page }) => {
  await openReport(page);
  await expect(dialog(page).locator('form').getByRole('button', { name: 'Send', exact: true })).toHaveAttribute('type', 'submit');
  await field(page).fill('  the feed is empty  ');
  await send(page).click();
  await expect(dialog(page).getByText('Thank you, your message is saved', { exact: true })).toBeVisible();

  for (let i = 0; i < 9; i++) expect((await sendProblem(page, `n${i}`)).status()).toBe(204);
  expect((await sendProblem(page, 'too many')).status()).toBe(429);
});

test('[040-AC10] Enter sends a problem once, Shift+Enter starts a new line', async ({ page }) => {
  await openReport(page);
  await field(page).fill('one');
  await field(page).press('Shift+Enter');
  await field(page).pressSequentially('two');
  await expect(dialog(page).getByText('Thank you, your message is saved', { exact: true })).toHaveCount(0);

  await field(page).press('Enter');
  await expect(dialog(page).getByText('Thank you, your message is saved', { exact: true })).toBeVisible();
});

test('[040-AC11] empty text, text longer than 1000 and the eleventh in an hour are refused, and the typed text stays', async ({ page }) => {
  await openReport(page);
  for (const text of ['', '   ', 'x'.repeat(1001)]) {
    await field(page).fill(text);
    await expect(send(page)).toBeDisabled();
    await field(page).press('Enter');
    await expect(field(page)).toHaveValue(text);
  }

  await field(page).fill('x'.repeat(1000));
  await expect(send(page)).toBeEnabled();

  for (let i = 0; i < 10; i++) expect((await sendProblem(page, `n${i}`)).status()).toBe(204);
  await field(page).fill('the eleventh');
  await send(page).click();
  await expect(dialog(page).getByRole('alert')).toBeVisible();
  await expect(field(page)).toHaveValue('the eleventh');
  await expect(dialog(page).getByText('Thank you, your message is saved', { exact: true })).toHaveCount(0);
});
