import { field, messages, newPerson, sendText } from './chats';
import { expect, test, webUrl, type Page } from './fixtures';
import { tabTo } from './keyboard';
import { png } from './pictures';
import { publish } from './posts';
import { newAuthor } from './stories';

const inMain = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true });

test('[009-AC49] a text, a photo, a reaction and deleting by keyboard; a new message is announced', async ({ page, account, browser }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  await page.goto(`/messages/${boris.username}`);
  await expect(messages(page)).toHaveCount(1);
  await tabTo(page, field(page));
  await page.keyboard.type('Hello');
  await page.keyboard.press('Enter');
  await expect(messages(page)).toHaveCount(2);

  // listens in time: Enter is faster than the start of listening
  const chooser = page.waitForEvent('filechooser');
  await tabTo(page, inMain(page, 'Choose photo'));
  await page.keyboard.press('Enter');
  await (await chooser).setFiles({ name: 'sea.png', mimeType: 'image/png', buffer: png(60, 40) });
  await expect(field(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(messages(page).getByRole('img')).toHaveCount(1);
  await expect(messages(page)).toHaveCount(3);

  await page.reload();
  await expect(messages(page)).toHaveCount(3);
  await tabTo(page, messages(page).first().getByRole('button', { name: 'React' }));
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('dialog', { name: 'React' }).getByRole('button', { name: '👍' }));
  await page.keyboard.press('Enter');
  await expect(messages(page).first().getByRole('button', { name: 'React 👍' })).toBeVisible();

  await tabTo(page, messages(page).last().getByRole('button', { name: 'Delete message' }));
  await page.keyboard.press('Enter');
  const question = page.getByRole('alertdialog');
  await tabTo(page, question.getByRole('button', { name: 'Delete' }), question);
  await page.keyboard.press('Enter');
  await expect(messages(page)).toHaveCount(2);

  // a log tells about what is added to it
  await sendText(boris.request, account!.username, 'news');
  await expect(page.getByRole('main').getByRole('log')).toContainText('news');
});

test('[009-AC49] a post and a text about a Story by keyboard', async ({ page, account, browser, playwright }) => {
  const boris = await newPerson(browser);
  await sendText(boris.request, account!.username);
  const post = await publish(page.request);
  await page.goto(`/p/${post.id}`);
  await tabTo(page, page.getByRole('button', { name: 'Share', exact: true }));
  await page.keyboard.press('Enter');
  const window = page.getByRole('dialog', { name: 'Share', exact: true });
  await tabTo(page, window.getByRole('button', { name: new RegExp(boris.username) }), window);
  await page.keyboard.press('Enter');
  await tabTo(page, window.getByRole('button', { name: 'Send', exact: true }), window);
  await page.keyboard.press('Enter');
  await expect(window.getByRole('status').filter({ hasText: /^Sent$/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(window).toHaveCount(0);

  const anna = await newAuthor(playwright);
  await page.goto(`/stories/${anna.username}`);
  await tabTo(page, page.getByRole('button', { name: 'Message the author' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Message the author' }).getByRole('textbox')).toBeFocused();
  await page.keyboard.type('nice');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Message the author' })).toHaveCount(0);
  const { messages: sent } = await (await anna.request.get(`${webUrl}/api/chats/with/${account!.username}`)).json();
  expect(sent).toMatchObject([{ kind: 'story', text: 'nice' }]);
});
