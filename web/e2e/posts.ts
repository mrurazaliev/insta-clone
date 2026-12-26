import type { APIRequestContext, Page, Locator } from '@playwright/test';
import type { Picture } from './create-window';
import { filesUrl, webUrl } from './fixtures';
import { png } from './pictures';

type Shape = 'square' | 'portrait' | 'landscape';
type Options = { caption?: string; shape?: Shape; photos?: Buffer[]; videos?: (Picture | null)[] };

export type Post = {
  id: string;
  author: string;
  authorAvatar: string | null;
  own: boolean;
  likes: number;
  liked: boolean;
  comments: number;
  reposts: number;
  reposted: boolean;
  saved: boolean;
  isEdited: boolean;
  isAi: boolean;
  alts: string[];
  repostedBy?: { username: string; others: number } | null;
  shape: Shape;
  caption: string;
  createdAt: string;
  photos: string[];
  videos: ({ link: string; hasSound: boolean } | null)[];
  video: { link: string; hasSound: boolean } | null;
};

// Publishes a post past the window, on behalf of whoever is logged in. The photo of a video is its cover.
export async function publish(request: APIRequestContext, { caption = 'a quiet evening', shape = 'square', photos = [png(300, 300)], videos = [] }: Options = {}) {
  const ids: string[] = [];
  for (const [index, data] of photos.entries()) {
    const res = await request.post(`${webUrl}/api/photos?shape=${shape}`, { data, headers: { 'Content-Type': 'image/png' } });
    if (res.status() !== 201) throw new Error(`a photo was answered ${res.status()}`);
    const { id } = await res.json();
    ids.push(id);
    const video = videos[index];
    if (!video) continue;
    const sent = await request.post(`${webUrl}/api/photos/${id}/video`, { data: video.buffer, headers: { 'Content-Type': video.mimeType } });
    if (sent.status() !== 201) throw new Error(`a video was answered ${sent.status()} ${await sent.text()}`);
  }

  const res = await request.post(`${webUrl}/api/posts`, { data: { requestId: crypto.randomUUID(), shape, caption, photos: ids } });
  if (res.status() !== 201) throw new Error(`a post was answered ${res.status()}`);
  return (await res.json()) as Post;
}

const day = 24 * 60 * 60_000;

// A post that only the page knows: for tests that need a feed of their own.
export const madeUpPost = (n: number, changes: Partial<Post> = {}): Post => ({
  id: `post-${n}`,
  author: 'anna',
  authorAvatar: null,
  own: false,
  likes: 0,
  liked: false,
  comments: 0,
  reposts: 0,
  reposted: false,
  saved: false,
  isEdited: false,
  isAi: false,
  alts: [],
  shape: 'portrait',
  caption: `caption ${n}`,
  createdAt: new Date(Date.now() - day).toISOString(),
  photos: [`${filesUrl}/files/photo-${n}`],
  videos: [],
  video: null,
  ...changes,
});

export const madeUpPosts = (count: number) => Array.from({ length: count }, (_, i) => madeUpPost(i + 1));

// Answers for the feed as the server does, from this list of posts, and for the storage. The test can change the list.
export async function fakeFeed(page: Page, posts: Post[]) {
  const feed = {
    posts,
    // the places the page has asked for: '' is the beginning
    asked: [] as string[],
    // the photos it has asked for, in order
    photos: [] as string[],
    fails: false,
  };

  await page.route('**/api/feed*', async (route) => {
    const after = new URL(route.request().url()).searchParams.get('after') ?? '';
    feed.asked.push(after);
    if (feed.fails) return route.fulfill({ status: 500, json: { code: 'server_error' } });
    // a deleted post keeps its place, as its time does on the server
    const start = after ? Number(after) : Infinity;
    const older = feed.posts.filter((post) => place(post) < start);
    const part = older.slice(0, 10);
    await route.fulfill({ json: { posts: part, next: older.length > 10 ? String(place(part.at(-1)!)) : null } });
  });
  await page.route(`${filesUrl}/**`, async (route) => {
    feed.photos.push(new URL(route.request().url()).pathname.replace('/files/', ''));
    await route.fulfill({ contentType: 'image/png', body: png(8, 10) });
  });

  return feed;
}

// post-1 is the newest
const place = (post: Post) => 1000 - Number(post.id.replace('post-', ''));

// The real feed, or the section «Reels», without the posts of other tests, which publish at the same time.
export async function onlyPostsOf(page: Page, author: string, list: 'feed' | 'reels' = 'feed') {
  await page.route(`**/api/${list}*`, async (route) => {
    try {
      const response = await route.fetch();
      let { posts, next } = await response.json();
      // the posts of this author can already be further down than the first part
      for (let part = 1; next && part < 10; part++) {
        const older = await (await page.request.get(`${webUrl}/api/${list}?after=${encodeURIComponent(next)}`)).json();
        posts = posts.concat(older.posts);
        next = older.next;
      }
      await route.fulfill({ response, json: { posts: posts.filter((post: Post) => post.author === author), next: null } });
    } catch {
      // the test has ended before the answer came
    }
  });
}

// the caption of a post, not a text among its comments
export const captionOf = (post: Locator) => post.locator('p.whitespace-pre-wrap');
