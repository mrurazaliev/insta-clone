type Dated = { id: string; createdAt: string };
type Part<T> = { posts: T[]; next: string | null };

const olderThan = (item: Dated, post: Dated) => item.createdAt < post.createdAt || (item.createdAt === post.createdAt && item.id < post.id);

// Newest first, as the feed, Reels and the profile. If that place is not loaded yet, the list stays as it is.
export function placeByDate<T extends Dated>(pages: Part<T>[], post: T) {
  if (!pages[0] || pages.some((part) => part.posts.some(({ id }) => id === post.id))) return;
  for (const part of pages) {
    const at = part.posts.findIndex((item) => olderThan(item, post));
    if (at >= 0) {
      part.posts.splice(at, 0, post);
      return;
    }
  }
  const last = pages.at(-1)!;
  if (last.next === null) last.posts.push(post);
}
