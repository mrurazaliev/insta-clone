'use client';

import { useRef } from 'react';
import { useGetProfileQuery } from '@/features/profile/api';
import { FollowButton } from '@/features/profile/components/follow-button';
import { Comments } from '@/features/reactions/components/comments';
import { PostActions } from '@/features/reactions/components/post-actions';
import { ReelInPost } from '@/features/reels/components/reel-in-post';
import { ratios } from '@/shared/lib/photo-shapes';
import { cn } from '@/shared/lib/utils';
import type { Post } from '../api';
import { PhotoCarousel } from './photo-carousel';
import { PostCaption } from './post-caption';
import { PostHeader } from './post-header';
import { PostTime } from './post-time';

// An open post: the photo or the video on the left, everything else beside it; on a phone one below the other.
// The place it stands in gives `--height`, and `--below-field` when something lies over the bottom of a phone's screen.
export function PostView({ post, className }: { post: Post; className?: string }) {
  const field = useRef<HTMLTextAreaElement>(null);

  return (
    <article
      style={{ '--ratio': ratios[post.shape] } as React.CSSProperties}
      className={cn(
        // as wide as the photo in full height and the column beside it
        'mx-auto w-full bg-background [--side:20rem] md:grid md:h-(--height) md:w-[min(var(--width,100%),calc(var(--height)*var(--ratio)+var(--side)))] lg:[--side:24rem]',
        'md:grid-cols-[minmax(0,1fr)_var(--side)] md:grid-rows-[auto_minmax(0,1fr)] md:overflow-hidden md:rounded-xl md:border',
        className,
      )}
    >
      <PostHeader post={post} className="border-b py-1 md:col-start-2">
        {!post.own && <FollowAuthor username={post.author} />}
      </PostHeader>
      <div className="md:@container-size md:col-start-1 md:row-span-2 md:row-start-1 md:flex md:flex-col md:justify-center md:bg-muted">
        {post.video ? <ReelInPost post={post} near="seen" fit /> : <PhotoCarousel post={post} near="seen" fit />}
      </div>
      <Comments
        post={post}
        field={field}
        className="md:col-start-2"
        caption={post.caption && <PostCaption text={post.caption} />}
        actions={
          <>
            <PostActions post={post} onComment={() => field.current?.focus()} />
            <div className="px-3 pb-2">
              <PostTime post={post} />
            </div>
          </>
        }
      />
    </article>
  );
}

// Nothing until it is known whether this person follows the author already.
function FollowAuthor({ username }: { username: string }) {
  const { data } = useGetProfileQuery(username);
  return data && <FollowButton profile={data} />;
}
