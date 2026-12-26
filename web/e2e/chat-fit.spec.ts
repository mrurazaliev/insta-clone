import { randomUUID } from 'node:crypto';
import { messages, newPerson, sendText } from './chats';
import { lowContrast } from './contrast';
import { expect, prefer, test, webUrl, type APIRequestContext, type Page } from './fixtures';
import { png } from './pictures';
import { publish } from './posts';
import { newAuthor, publishStory } from './stories';

const widths = [360, 414, 767, 768, 1024, 1279, 1280, 1920];
const longWord = 'longwordwithoutspaces'.repeat(10);

const sendAny = async (request: APIRequestContext, to: string, data: object) => {
  const res = await request.post(`${webUrl}/api/chats/with/${to}/messages`, { data: { requestId: randomUUID(), ...data } });
  expect(res.status()).toBe(201);
};

// a chat with a message of every kind, with the longest texts
async function fillChat(his: APIRequestContext, mine: APIRequestContext, me: string, him: string) {
  const post = await publish(his, { caption: longWord });
  const photo = await his.post(`${webUrl}/api/chat-photos`, { data: png(300, 90), headers: { 'Content-Type': 'image/png' } });
  await sendAny(his, me, { photo: (await photo.json()).id, text: longWord });
  await sendAny(his, me, { post: post.id, text: longWord });
  await publishStory(his, { mentions: [{ username: me, x: 50, y: 50 }] });
  await sendAny(his, me, { story: (await publishStory(mine)).id, text: longWord });
  const { id } = await sendText(mine, him, 'слово word');
  expect((await his.put(`${webUrl}/api/messages/${id}/reaction`, { data: { emoji: '❤️' } })).ok()).toBe(true);
  return post;
}

async function check(page: Page, screen: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `${screen} ${width}px`).toBe(width);
    const cut = () =>
      page.evaluate(() => [...document.querySelectorAll('main *, [role=dialog] *')].filter((one) => getComputedStyle(one).overflowY === 'auto' && one.scrollWidth > one.clientWidth).length);
    await expect.poll(cut, `${screen} ${width}px`).toBe(0);
    if (width !== 360 && width !== 1280) continue;
    await expect.poll(() => lowContrast(page), `${screen} ${width}px`).toEqual([]);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${screen.replace(/\W+/g, '-')}-${width}.png` });
  }
}

for (const [locale, theme] of [['en', 'dark'], ['ru', 'light']] as const) {
  test(`[009-AC47] [009-AC48] every message and window fits and is readable (${locale}, ${theme})`, async ({ page, account, browser, playwright }) => {
    test.setTimeout(120_000);
    const boris = await newPerson(browser);
    const post = await fillChat(boris.request, page.request, account!.username, boris.username);
    await prefer(page.request, { locale, theme });
    const words = { en: ['Photo from', 'Mentioned in a story', 'Message about a story'], ru: ['Фото от', 'Упоминание в Story', 'Сообщение о Story'] }[locale];

    await page.goto(`/messages/${boris.username}`);
    await expect(messages(page)).toHaveCount(5);
    await expect(messages(page).getByRole('img', { name: new RegExp(words[0]!) })).toBeVisible();
    for (const word of words.slice(1)) await expect(messages(page).getByText(word, { exact: true })).toBeVisible();
    // what people wrote is never translated
    await expect(messages(page).last()).toContainText('слово word');
    await check(page, `chat ${locale} ${theme}`);
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.getByRole('main').getByRole('textbox').last()).toBeInViewport({ ratio: 1 });

    await page.goto(`/p/${post.id}`);
    await page.getByRole('button', { name: /^(Send in a chat|Отправить в чат)$/ }).click();
    const window = page.getByRole('dialog', { name: /^(Send in a chat|Отправить в чат)$/ });
    await window.getByRole('textbox').last().fill(longWord);
    await expect(window.getByRole('button', { name: new RegExp(boris.username) })).toBeVisible();
    await check(page, `window ${locale} ${theme}`);

    const anna = await newAuthor(playwright);
    await page.goto(`/stories/${anna.username}`);
    await page.getByRole('button', { name: /^(Message the author|Написать автору)$/ }).click();
    const field = page.getByRole('dialog', { name: /^(Message the author|Написать автору)$/ }).getByRole('textbox');
    await field.fill(longWord);
    await check(page, `story ${locale} ${theme}`);
    await expect(field).toBeInViewport({ ratio: 1 });
  });
}
