'use client';

import { PostActions } from '@/features/reactions/components/post-actions';
import type { Post } from '../api';
import { PhotoCarousel, type Near } from './photo-carousel';
import { PostCaption } from './post-caption';
import { PostHeader } from './post-header';
import { PostTime } from './post-time';

// `folded` keeps only two lines of a long caption.
export function PostCard({ post, near, folded }: { post: Post; near: Near; folded?: boolean }) {
  return (
    <article className="mx-auto w-full max-w-[470px]">
      <PostHeader post={post} />
      <PhotoCarousel post={post} near={near} />
      <PostActions post={post} />
      <div className="flex flex-col items-start gap-1 px-3 py-3 text-sm">
        {post.caption && <PostCaption text={post.caption} folded={folded} />}
        <PostTime post={post} />
      </div>
    </article>
  );
}
