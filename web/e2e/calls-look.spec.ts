import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { allow, answer, button, connected, falseDevices, friendWithBrowser, incoming, openChat, talk } from './calls';
import { lowContrast } from './contrast';
import { expect, prefer, test, type Page } from './fixtures';
import { tabTo } from './keyboard';

test.use({ launchOptions: falseDevices });
test.describe.configure({ timeout: 90_000 });

const soon = { timeout: 6000 };
const widths = [360, 768, 1280];

async function look(page: Page, screen: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 740 });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `${screen} ${width}px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await page.waitForTimeout(200);
  expect(await lowContrast(page), screen).toEqual([]);
}

for (const [language, t] of Object.entries({ en, ru })) {
  for (const theme of ['light', 'dark']) {
    test(`[028-AC12] a video call in ${language}, ${theme}: everything fits from 360 px and can be read`, async ({ page, context, account, browser }) => {
      await allow(context);
      const boris = await friendWithBrowser(browser, account!.username);
      for (const request of [page.request, boris.request]) await prefer(request, { locale: language, theme });
      await boris.page.reload();
      await page.goto(`/messages/${boris.username}`);
      const call = page.getByRole('main').getByRole('button', { name: t['call.video'], exact: true });
      await expect(call).toBeVisible();
      await look(page, 'chat');
      await call.click();

      const mine = page.getByRole('region', { name: t['call.video'] });
      const ringing = boris.page.getByRole('dialog', { name: new RegExp(account!.username) });
      await expect(mine.getByRole('status')).toHaveText(t['call.calling'], soon);
      await expect(ringing).toBeVisible(soon);
      await expect(ringing).toHaveAccessibleName(t['call.incomingVideo'].replace(/\{\w+\}/, account!.username));
      await look(boris.page, 'incoming');
      await ringing.getByRole('button', { name: t['call.answer'] }).click();

      const names = (['call.mute', 'call.cameraOff', 'call.hangUp'] as const).map((key) => t[key]);
      await expect(mine.getByText(/^\d+:\d\d$/)).toBeVisible({ timeout: 15_000 });
      await look(page, 'talking');
      for (const name of names) await expect(mine.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: `test-results/look/talk-${language}-${theme}.png` });
      await mine.getByRole('button', { name: t['call.hangUp'] }).click();
      const theirs = boris.page.getByRole('region', { name: t['call.video'] });
      await expect(theirs.getByRole('status')).toHaveText(t['call.over'], soon);
      await look(boris.page, 'over');
    });
  }
}

test('[028-AC12] calling, answering and hanging up with the keyboard; the focus returns', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username, '/messages');
  await boris.page.goto(`/messages/${account!.username}`);
  const text = boris.page.getByRole('main').getByRole('textbox', { name: 'Message…' });
  await text.focus();
  await openChat(page, boris.username);
  const call = page.getByRole('main').getByRole('button', { name: 'Call', exact: true });
  await tabTo(page, call);
  await page.keyboard.press('Enter');
  await expect(talk(page)).toBeFocused();

  // the keys of whoever was typing do nothing to the call
  await expect(incoming(boris.page)).toBeFocused(soon);
  for (const key of ['Enter', 'Space', 'Escape']) await boris.page.keyboard.press(key);
  await expect(incoming(boris.page)).toBeVisible();
  await tabTo(boris.page, incoming(boris.page).getByRole('button', { name: 'Answer' }));
  await boris.page.keyboard.press('Enter');
  await connected(page, boris.page);
  await expect(talk(boris.page)).toBeFocused();

  await tabTo(page, button(page, 'Mute'));
  await page.keyboard.press('Space');
  await expect(button(page, 'Unmute')).toBeFocused();
  await tabTo(page, button(page, 'Hang up'));
  await page.keyboard.press('Enter');
  await expect(call).toBeFocused();
});

test('[028-AC1] [028-AC12] a call rings above an open window, and the window stays', async ({ page, context, account, browser }) => {
  await allow(context);
  const boris = await friendWithBrowser(browser, account!.username, '/messages');
  await boris.page.getByRole('main').getByRole('button', { name: 'New message' }).first().click();
  const below = boris.page.getByRole('dialog', { name: 'New message' });
  await expect(below).toBeVisible();
  await openChat(page, boris.username);
  await page.getByRole('main').getByRole('button', { name: 'Call', exact: true }).click();
  await answer(boris.page);
  await connected(page, boris.page);
  await expect(below).toBeVisible();
  await button(boris.page, 'Hang up').click();
  await expect(talk(boris.page)).toHaveCount(0);
  await expect(below).toBeVisible();
});
