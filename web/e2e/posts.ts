import type { APIRequestContext } from '@playwright/test';
import { webUrl } from './fixtures';
import { png } from './pictures';

type Shape = 'square' | 'portrait' | 'landscape';
type Options = { caption?: string; shape?: Shape; photos?: Buffer[] };

export type Post = {
  id: string;
  author: string;
  own: boolean;
  shape: Shape;
  caption: string;
  createdAt: string;
  photos: string[];
};

// Publishes a post past the window, on behalf of whoever is logged in.
export async function publish(request: APIRequestContext, { caption = 'a quiet evening', shape = 'square', photos = [png(300, 300)] }: Options = {}) {
  const ids: string[] = [];
  for (const data of photos) {
    const res = await request.post(`${webUrl}/api/photos?shape=${shape}`, { data, headers: { 'Content-Type': 'image/png' } });
    if (res.status() !== 201) throw new Error(`a photo was answered ${res.status()}`);
    ids.push((await res.json()).id);
  }

  const res = await request.post(`${webUrl}/api/posts`, { data: { requestId: crypto.randomUUID(), shape, caption, photos: ids } });
  if (res.status() !== 201) throw new Error(`a post was answered ${res.status()}`);
  return (await res.json()) as Post;
}
