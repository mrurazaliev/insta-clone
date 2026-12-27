import { expect, type Page, type Request, type Route } from '@playwright/test';

export const wakingText = 'The server is waking up. This usually takes about a minute.';

// What a sleeping server looks like to the site: it is silent, refuses, or the hosting answers with its own page.
export type Sleep = 'silence' | 'refusal' | 'page';

const asleep: Record<Exclude<Sleep, 'silence'>, (route: Route) => Promise<void>> = {
  refusal: (route) => route.abort('connectionrefused'),
  page: (route) => route.fulfill({ status: 502, contentType: 'text/html', body: '<html>Service waking up</html>' }),
};

// Opens a page and waits for its first request: only then the time of the page can be moved forward.
export async function openAsking(page: Page, address: string) {
  // the page itself opens slowly when the site cannot check the session
  const asked = page.waitForRequest('**/api/account', { timeout: 15_000 });
  await page.goto(address);
  await asked;
}

// Opens the site and waits until the opening screen has gone: it stands over the first page while that has no answers (CR-023).
export async function openSite(page: Page, address = '/profile') {
  const requests = unanswered(page);
  await openAsking(page, address);
  await expect(page.locator('.splash')).toHaveCount(0);
  // a late answer would show an awake server
  await expect.poll(() => requests.size).toBe(0);
}

// Goes to another section without a reload, as a link does. «Notifications» would open as a panel over the page.
export async function goInside(page: Page, address: string) {
  const asked = page.waitForRequest((request) => /\/api\/(?!chats\/news)/.test(request.url()));
  await page.evaluate((to) => (window as unknown as { next: { router: { push: (to: string) => void } } }).next.router.push(to), address);
  await asked;
}

// A section that is opened in an open site while the server sleeps.
export async function openAsleep(page: Page, address: string, { sleep, from }: { sleep?: Sleep; from?: string } = {}) {
  const server = await sleepingServer(page, sleep);
  await server.wake();
  await openSite(page, from);
  server.fallAsleep();
  server.requests.length = 0;
  await goInside(page, address);
  return server;
}

// The requests that have no answer yet, from now on. An answer that comes while the page waits shows an awake server.
export function unanswered(page: Page) {
  const requests = new Set<Request>();
  page.on('request', (request) => request.url().includes('/api/') && requests.add(request));
  page.on('requestfinished', (request) => requests.delete(request));
  page.on('requestfailed', (request) => requests.delete(request));
  return requests;
}

// Call it before the time is moved forward: the question about news every 3 seconds would show an awake server.
// Puts the server to sleep for this page. After wake() the real server answers, the held requests too.
export async function sleepingServer(page: Page, sleep: Sleep = 'silence') {
  const requests: string[] = [];
  const held: Route[] = [];
  let awake = false;

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    requests.push(`${request.method()} ${new URL(request.url()).pathname}`);
    if (awake) return route.fallback();
    if (sleep === 'silence') return void held.push(route);
    await asleep[sleep](route);
  });

  return {
    // every request the page has sent, for example "GET /api/account"
    requests,
    count: (name: string) => requests.filter((request) => request === name).length,
    wake: async () => {
      awake = true;
      // the page has given up on some of them
      for (const route of held.splice(0)) await route.fallback().catch(() => {});
    },
    fallAsleep: () => {
      awake = false;
    },
  };
}
