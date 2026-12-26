import { en } from '../src/shared/lib/i18n/en';
import { ru } from '../src/shared/lib/i18n/ru';
import { lowContrast } from './contrast';
import { photos } from './discovery';
import { expect, prefer, test } from './fixtures';
import { publish } from './posts';
import { otherPerson } from './reactions';
import { fakeReposts, makeRepost, repost, tab, undo } from './reposts';

for (const [language, t] of Object.entries({ en, ru })) {
  test(`[014-AC16] in ${language} the button and the tab are readable in both themes, nothing scrolls sideways from 360 to 1920 px`, async ({ page, account, playwright }) => {
    test.setTimeout(90_000);
    const { id } = await publish((await otherPerson(playwright)).request);
    await makeRepost(page.request, id);
    await fakeReposts(page, 5);
    await prefer(page.request, { locale: language });

    for (const theme of ['light', 'dark']) {
      await prefer(page.request, { theme });
      for (const path of [`/p/${id}`, `/${account!.username}/reposts`]) {
        await page.goto(path);
        await expect(
          path.startsWith('/p/')
            ? page.getByRole('button', { name: t['repost.undo'], exact: true })
            : page.getByRole('link', { name: t['repost.tab'], exact: true }),
        ).toBeVisible();
        for (const width of [360, 414, 767, 768, 1024, 1280, 1920]) {
          await page.setViewportSize({ width, height: 800 });
          const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(extra, `${path} ${theme} ${width}px`).toBeLessThanOrEqual(0);
        }
        expect(await lowContrast(page), `${path} ${theme}`).toEqual([]);
      }
    }
  });
}

test('[014-AC16] the button and the tabs work from the keyboard', async ({ page, account, playwright }) => {
  const { id } = await publish((await otherPerson(playwright)).request);
  await page.goto(`/p/${id}`);
  await repost(page).focus();
  await page.keyboard.press('Enter');
  await expect(undo(page)).toBeFocused();

  await page.goto(`/${account!.username}`);
  await page.getByRole('main').getByRole('link', { name: 'Posts', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(tab(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/${account!.username}/reposts`);
  await expect(photos(page)).toHaveCount(1);
});
