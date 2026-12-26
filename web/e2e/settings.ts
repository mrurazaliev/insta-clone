import type { Page } from '@playwright/test';

const main = (page: Page) => page.getByRole('main');

// in the header: the first steps have a link with the same words
export const editProfile = (page: Page) => main(page).locator('header').getByRole('link', { name: 'Edit profile', exact: true });
export const settingsList = (page: Page) => main(page).getByRole('navigation', { name: 'Settings' });
export const part = (page: Page, name: string) => settingsList(page).getByRole('link', { name, exact: true });
export const field = (page: Page, name: string) => main(page).getByRole('textbox', { name, exact: true });
export const save = (page: Page) => main(page).getByRole('button', { name: 'Save', exact: true }).click();
export const saved = (page: Page) => main(page).getByText('Profile saved', { exact: true });
