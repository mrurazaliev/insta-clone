import { fakeSearch, loadError, madeUpPeople, main, people, searchField, tryAgain } from './discovery';
import { createAccount, expect, prefer, test, webUrl } from './fixtures';

const emptyText = 'People you find will appear here. Meanwhile, take a look at new posts.';

test('[007-AC1] any part of the username or the name finds a person', async ({ page, request }) => {
  const { username } = await createAccount(request);
  const res = await request.patch(`${webUrl}/api/profiles`, { data: { name: `Анна ${username.slice(1)}`, bio: '' } });
  expect(res.status()).toBe(200);
  await page.goto('/search');

  await searchField(page).fill(username.slice(3).toUpperCase());
  await expect(people(page)).toHaveCount(1);
  await expect(people(page)).toContainText(username);

  await searchField(page).fill(`анна ${username.slice(1)}`);
  await expect(people(page)).toHaveCount(1);
  await expect(people(page)).toContainText(`Анна ${username.slice(1)}`);
});

test('[007-AC2] when there are more than 30 people, the site asks to be more exact', async ({ page }) => {
  const server = await fakeSearch(page, { people: madeUpPeople(30), more: true });
  await page.goto('/search');
  const more = main(page).getByText('These are the first 30 people. Type more to find the others.');

  await searchField(page).fill('per');
  await expect(people(page)).toHaveCount(30);
  await expect(people(page).first()).toContainText('person.1');
  await expect(more).toBeVisible();

  server.answer = { people: madeUpPeople(1), more: false };
  await searchField(page).fill('person.1');
  await expect(people(page)).toHaveCount(1);
  await expect(more).toBeHidden();
});

test('quick typing is one request, spaces and «@» do not matter', async ({ page }) => {
  const server = await fakeSearch(page, { people: madeUpPeople(1), more: false });
  await page.goto('/search');

  await searchField(page).pressSequentially(' @anna ', { delay: 20 });
  await expect(people(page)).toHaveCount(1);

  expect(server.asked).toEqual(['anna']);
});

test('[007-AC4] a late answer does not replace a newer one', async ({ page }) => {
  let answerFirst = () => {};
  const held = new Promise<void>((resolve) => (answerFirst = resolve));
  let firstAnswered = false;
  await page.route('**/api/search*', async (route) => {
    const text = new URL(route.request().url()).searchParams.get('text')!;
    if (text === 'first') await held;
    await route.fulfill({ json: { people: [{ username: `found.by.${text}`, name: '', avatar: null }], more: false } }).catch(() => {});
    if (text === 'first') firstAnswered = true;
  });
  await page.goto('/search');
  const asked = page.waitForRequest('**/api/search?text=first');
  await searchField(page).fill('first');
  await asked;

  await searchField(page).fill('second');
  await expect(people(page)).toContainText('found.by.second');
  answerFirst();
  await expect.poll(() => firstAnswered).toBe(true);
  await page.waitForTimeout(300);

  await expect(people(page)).toHaveCount(1);
  await expect(people(page)).toContainText('found.by.second');
});

test('[007-AC5] a person opens, «Back» returns the text and the list, a reload too', async ({ page, request }) => {
  const { username } = await createAccount(request);
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link', { name: 'Search' }).click();
  await searchField(page).fill(username);

  await people(page).getByRole('link').click();
  await expect(page).toHaveURL(`/${username}`);
  await expect(main(page).getByRole('heading', { name: username })).toBeVisible();

  await page.goBack();
  await expect(searchField(page)).toHaveValue(username);
  await expect(people(page)).toHaveCount(1);
  await page.reload();
  await expect(searchField(page)).toHaveValue(username);
  await expect(people(page)).toHaveCount(1);

  // typing has not filled the history
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('[007-AC6] an empty field has the text of the section, and nobody found is said', async ({ page }) => {
  await fakeSearch(page, { people: [], more: false });
  for (const [locale, field, empty, open, nobody] of [
    ['en', 'Search', emptyText, 'Open Explore', 'Nobody found. Check the spelling.'],
    ['ru', 'Поиск', 'Здесь появятся люди, которых вы найдёте. Пока посмотрите новые публикации.', 'Открыть Интересное', 'Никого не нашли. Проверьте, нет ли ошибки.'],
  ] as const) {
    await prefer(page.request, { locale });
    await page.goto('/search');
    const box = main(page).getByRole('searchbox', { name: field });
    await expect(main(page).getByText(empty)).toBeVisible();
    await expect(main(page).getByRole('link', { name: open })).toHaveAttribute('href', '/explore');

    await box.fill('nobody');
    await expect(main(page).getByRole('status').filter({ hasText: nobody })).toBeVisible();
    await expect(main(page).getByText(empty)).toBeHidden();

    await box.fill(' @ ');
    await expect(main(page).getByText(empty)).toBeVisible();
  }
});

test('[007-AC7] an error keeps the text, and «Try again» helps', async ({ page }) => {
  const server = await fakeSearch(page, { people: madeUpPeople(2), more: false });
  server.fails = true;
  await page.goto('/search');

  await searchField(page).fill('person');
  await expect(main(page).getByText(loadError)).toBeVisible();
  await expect(searchField(page)).toHaveValue('person');

  server.fails = false;
  await tryAgain(page);
  await expect(people(page)).toHaveCount(2);
  await expect(searchField(page)).toHaveValue('person');
});
