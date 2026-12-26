import { markRead, messages, newPerson, sendText } from './chats';
import { expect, test } from './fixtures';

test('[009-AC39] «Seen» stands under the last of my messages that was read', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  const first = await sendText(page.request, boris.username, 'first');
  await page.goto(`/messages/${boris.username}`);
  await expect(messages(page)).toHaveCount(1);
  const seen = page.getByRole('log').getByText('Seen', { exact: true });
  await expect(seen).toHaveCount(0);

  await markRead(boris.request, account!.username, first.number);
  await expect(messages(page).nth(0)).toContainText('Seen');

  // a later message was not read yet, and his own one never has the word
  await sendText(page.request, boris.username, 'second');
  const his = await sendText(boris.request, account!.username, 'his');
  await expect(messages(page)).toHaveCount(3);
  await expect(messages(page).nth(0)).toContainText('Seen');
  await expect(seen).toHaveCount(1);

  await markRead(boris.request, account!.username, his.number);
  await expect(messages(page).nth(1)).toContainText('Seen');
  await expect(seen).toHaveCount(1);
});
