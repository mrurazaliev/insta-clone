import type { APIRequestContext } from '@playwright/test';
import { webUrl } from './fixtures';
import { png } from './pictures';

type Options = { photo?: Buffer; color?: string; mentions?: { username: string; x: number; y: number }[] };

// Publishes a Story past the window, on behalf of whoever is logged in.
export async function publishStory(request: APIRequestContext, { photo = png(90, 160), color = '#102030', mentions = [] }: Options = {}) {
  const sent = await request.post(`${webUrl}/api/story-files?kind=photo`, { data: photo, headers: { 'Content-Type': 'image/png' } });
  if (sent.status() !== 201) throw new Error(`a file of a Story was answered ${sent.status()}`);

  const file = (await sent.json()).id;
  const res = await request.post(`${webUrl}/api/stories`, { data: { requestId: crypto.randomUUID(), file, color, mentions } });
  if (res.status() !== 201) throw new Error(`a Story was answered ${res.status()}`);
  return (await res.json()) as { id: string };
}
