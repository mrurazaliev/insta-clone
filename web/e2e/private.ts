import type { Browser, Page } from '@playwright/test';
import { createAccount, prefer, visitorAddress, webUrl } from './fixtures';

export const makePrivate = async (page: Page, isPrivate = true) => {
  const res = await page.request.patch(`${webUrl}/api/profiles`, { data: { name: '', bio: '', isPrivate } });
  if (res.status() !== 200) throw new Error(`closing answered ${res.status()}`);
};

export const follow = (page: Page, username: string) => page.request.put(`${webUrl}/api/profiles/${username}/follow`);

// another person with a browser of their own
export async function another(browser: Browser, locale = 'en') {
  const context = await browser.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': visitorAddress() } });
  const { username } = await createAccount(context.request);
  await prefer(context.request, { locale });
  return { username, page: await context.newPage() };
}

export const fails = { status: 503, json: { code: 'service_unavailable', message: 'Service unavailable' } };
