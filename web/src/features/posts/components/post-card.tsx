'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PostActions } from '@/features/reactions/components/post-actions';
import { ReelInPost } from '@/features/reels/components/reel-in-post';
import { Avatar } from '@/shared/ui/avatar';
import { useLocale } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import type { Post } from '../api';
import { PhotoCarousel, type Near } from './photo-carousel';
import { PostCaption } from './post-caption';
import { PostOptions } from './post-options';

// `folded` is for the feed: only two lines of a long caption, and a Reel without sound.
export function PostCard({ post, near, folded }: { post: Post; near: Near; folded?: boolean }) {
  return (
    <article className="mx-auto w-full max-w-[470px]">
      <header className="flex h-12 items-center justify-between gap-2 pr-1 pl-3">
        <h2 className="min-w-0 text-sm font-semibold">
          <Link href={`/${post.author}`} prefetch={false} className="flex items-center gap-2 rounded-sm hover:underline">
            <Avatar username={post.author} link={post.authorAvatar} className="size-8" />
            <span className="truncate">{post.author}</span>
          </Link>
        </h2>
        {post.own && <PostOptions post={post} />}
      </header>
      {post.video ? <ReelInPost post={post} near={near} silent={folded} /> : <PhotoCarousel post={post} near={near} />}
      <PostActions post={post} />
      <div className="flex flex-col items-start gap-1 px-3 py-3 text-sm">
        {post.caption && <PostCaption text={post.caption} folded={folded} />}
        <PostTime post={post} />
      </div>
    </article>
  );
}

function PostTime({ post }: { post: Post }) {
  const [locale] = useLocale();
  const now = useNow();
  const createdAt = new Date(post.createdAt);

  return (
    // not fetched in advance: a feed has many of them
    <Link href={`/p/${post.id}`} prefetch={false} className="rounded-sm text-xs text-muted-foreground hover:underline">
      <time dateTime={post.createdAt} title={createdAt.toLocaleString(locale)}>
        {timeAgo(createdAt, now, locale)}
      </time>
    </Link>
  );
}

// the time that keeps up with an open page
function useNow() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  return now;
}
