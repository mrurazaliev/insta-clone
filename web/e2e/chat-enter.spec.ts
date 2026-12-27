import { field, messages, newPerson, textsOf } from './chats';
import { expect, test, type Page } from './fixtures';
import { png } from './pictures';

const content = (page: Page) => page.getByRole('main');

const open = async (page: Page, username: string) => {
  await page.goto(`/messages/${username}`);
  await expect(field(page)).toBeVisible();
};

test('[009-AC5] [025-AC10] Enter sends the message, Shift+Enter begins a new line', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);

  await field(page).pressSequentially('one');
  await field(page).press('Shift+Enter');
  await field(page).pressSequentially('two');
  await expect(field(page)).toHaveValue('one\ntwo');
  await field(page).press('Enter');
  await expect(messages(page)).toHaveCount(1);
  await expect(field(page)).toHaveValue('');

  // the next one at once, without a click
  await page.keyboard.type('three');
  await page.keyboard.press('Enter');
  await expect(messages(page)).toHaveCount(2);
  expect(await textsOf(boris.request, account!.username)).toEqual(['one\ntwo', 'three']);
});

test('[009-AC6] [009-AC16] [025-AC11] [025-AC12] Enter sends nothing when there is nothing to send, and adds no line', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);

  for (const text of ['', '   ', 'a'.repeat(2201)]) {
    await field(page).fill(text);
    await field(page).press('Enter');
    await expect(field(page)).toHaveValue(text);
  }
  // Enter that ends a word of an input method: Playwright cannot type so, the event is made here
  await field(page).fill('にほん');
  await field(page).evaluate((element) =>
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })),
  );
  await page.waitForTimeout(300);
  expect(await textsOf(boris.request, account!.username)).toEqual([]);

  // twice, faster than the answer
  await field(page).press('Enter');
  await field(page).press('Enter');
  await expect(messages(page)).toHaveCount(1);
  await page.waitForTimeout(300);
  expect(await textsOf(boris.request, account!.username)).toEqual(['にほん']);
});

test('[009-AC23] Enter sends a chosen photo with the text', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await open(page, boris.username);
  await field(page).fill('from the sea');
  await content(page).locator('input[type="file"]').first().setInputFiles({ name: 'sea.png', mimeType: 'image/png', buffer: png(60, 40) });
  await expect(content(page).getByRole('img', { name: 'Photo', exact: true })).toBeVisible();
  await expect(field(page)).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(messages(page).getByRole('img')).toHaveCount(1);
  await expect(messages(page)).toHaveCount(1);
  await expect(messages(page)).toContainText('from the sea');
  await expect(field(page)).toHaveValue('');
});

test('[009-AC73] [025-AC10] in the small window Enter sends too', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/reels');
  await page.getByRole('button', { name: /^Messages/ }).click();
  const small = page.getByRole('region', { name: 'Messages' });
  await small.getByRole('button', { name: 'New message', exact: true }).click();
  await small.getByRole('textbox', { name: 'To:' }).fill(boris.username);
  await small.getByRole('listitem').getByRole('button').click();
  // the person is picked, and Enter goes on
  await page.keyboard.press('Enter');

  await small.getByRole('textbox', { name: 'Message…' }).fill('Hello');
  await page.keyboard.press('Enter');
  await expect(small.getByRole('listitem')).toContainText(['Hello']);
  expect(await textsOf(boris.request, account!.username)).toEqual(['Hello']);
});

test('[009-AC69] in «New message» Enter opens the chat with the picked person, and nothing without one', async ({ page, browser }) => {
  const boris = await newPerson(browser);
  await page.goto('/messages');
  await content(page).getByRole('button', { name: 'New message' }).click();
  const dialog = page.getByRole('dialog', { name: 'New message' });
  const to = dialog.getByRole('textbox', { name: 'To:' });
  await to.fill(boris.username);
  await expect(dialog.getByRole('listitem')).toHaveCount(1);
  await to.press('Enter');
  await expect(dialog).toBeVisible();

  // from the keyboard alone: Enter picks the person, Enter opens the chat
  const row = dialog.getByRole('listitem').getByRole('button');
  await row.focus();
  await row.press('Enter');
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/messages/${boris.username}`);
});
