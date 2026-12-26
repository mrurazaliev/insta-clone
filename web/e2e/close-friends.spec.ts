import { expect, test, webUrl } from './fixtures';
import { follow, main } from './instants';
import { serverError } from './panels';
import { otherPerson } from './reactions';

const saving = '**/api/close-friends/*';

test('[015-AC1] a follower is added from my profile, taken out, and it stays after a reload', async ({ page, account, playwright }) => {
  const boris = await otherPerson(playwright);
  await follow(boris.request, account!.username);
  await page.goto('/profile');
  await main(page).getByRole('link', { name: 'Close friends', exact: true }).click();
  await expect(page).toHaveURL(`/${account!.username}/close-friends`);
  await expect(main(page).getByRole('heading', { name: 'Close friends' })).toBeVisible();

  const person = main(page).getByRole('listitem').filter({ hasText: boris.username });
  await person.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(person.getByRole('button', { name: 'Remove', exact: true })).toBeEnabled();
  await page.reload();
  await person.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(person.getByRole('button', { name: 'Add', exact: true })).toBeEnabled();
  await page.reload();
  await expect(person.getByRole('button', { name: 'Add', exact: true })).toBeVisible();
});

test("[015-AC3] somebody else's list has neither a button nor a page", async ({ page, playwright }) => {
  const boris = await otherPerson(playwright);
  await page.goto(`/${boris.username}`);
  await expect(main(page).getByRole('heading', { name: boris.username })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Close friends' })).toHaveCount(0);

  await page.goto(`/${boris.username}/close-friends`);
  await expect(main(page).getByText('Page not found')).toBeVisible();
});

test('[015-AC4] without followers it says so', async ({ page, account }) => {
  await page.goto(`/${account!.username}/close-friends`);
  await expect(main(page).getByText('No followers yet', { exact: true })).toBeVisible();
});

test('[015-AC4] a change that failed goes back and says so', async ({ page, account, playwright }) => {
  const [boris, vera] = [await otherPerson(playwright), await otherPerson(playwright)];
  await follow(boris.request, account!.username);
  await follow(vera.request, account!.username);
  await page.goto(`/${account!.username}/close-friends`);
  const person = main(page).getByRole('listitem').filter({ hasText: boris.username });
  await page.route(saving, serverError);

  await person.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(person.getByRole('alert')).toHaveText("Couldn't save. Try again.");
  await expect(person.getByRole('button', { name: 'Add', exact: true })).toBeEnabled();

  // the person has unfollowed meanwhile
  await page.unroute(saving, serverError);
  await boris.request.delete(`${webUrl}/api/profiles/${account!.username}/follow`);
  await person.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(person.getByRole('alert')).toHaveText("They don't follow you anymore");
});
