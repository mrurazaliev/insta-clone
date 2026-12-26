'use client';

import { PostActions } from '@/features/reactions/components/post-actions';
import { ReelInPost } from '@/features/reels/components/reel-in-post';
import { RepostedBy } from '@/features/reposts/components/reposted-by';
import type { Post } from '../api';
import { PhotoCarousel, type Near } from './photo-carousel';
import { PostCaption } from './post-caption';
import { PostHeader } from './post-header';
import { PostTime } from './post-time';

// `folded` is for the feed: only two lines of a long caption, and videos without sound.
export function PostCard({ post, near, folded }: { post: Post; near: Near; folded?: boolean }) {
  return (
    <article className="mx-auto w-full max-w-[470px]">
      {post.repostedBy && <RepostedBy {...post.repostedBy} />}
      <PostHeader post={post} />
      {post.video ? <ReelInPost post={post} near={near} silent={folded} /> : <PhotoCarousel post={post} near={near} silent={folded} />}
      <PostActions post={post} />
      <div className="flex flex-col items-start gap-1 px-3 py-3 text-sm">
        {post.caption && <PostCaption text={post.caption} folded={folded} />}
        <PostTime post={post} />
      </div>
    </article>
  );
}
