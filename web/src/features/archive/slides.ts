import type { Post } from '@/features/posts/api';

type Slide = { photo: string; video: Post['video'] };

// A photo with a video is shown as that video; a Reel is its own video (029).
export function archiveSlides({ photos, videos, video }: Pick<Post, 'photos' | 'videos' | 'video'>): Slide[] {
  if (video) return photos.map((photo) => ({ photo, video }));
  return photos.map((photo, n) => ({ photo, video: videos[n] ?? null }));
}
