import type { Route } from '@playwright/test';
import { expect, type Page } from './fixtures';
import { inViewer, openPhoto } from './stories';

// The list of those who have seen the Story, above the viewer.
export const viewersPanel = (page: Page) => page.getByRole('dialog', { name: /^Seen by \d+$/ });

export const loadError = "Couldn't load. Check your connection and try again.";
export const sendFailed = "Couldn't send. Check your connection and try again.";
export const connectionLost = "Connection lost. Try again when you're back online.";
export const tooMany = 'Too many requests. Try again later.';
export const unavailable = 'Story unavailable';

export const serverError = (route: Route) => route.fulfill({ status: 500, json: { code: 'server_error' } });

// Opens the Stories of this person by the link. They stand still, so that a test has time.
export async function openStill(page: Page, author: string) {
  await page.goto(`/stories/${author}`);
  await expect(openPhoto(page)).toBeVisible();
  await inViewer(page, 'Pause').click();
}
