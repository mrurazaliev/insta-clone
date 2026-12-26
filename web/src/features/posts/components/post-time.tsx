'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLocale } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import type { Post } from '../api';
import { PostMarks } from './post-marks';

// How long ago it was published, which opens the page of the post, and what else is to be known about it.
export function PostTime({ post }: { post: Post }) {
  const [locale] = useLocale();
  const now = useNow();
  const createdAt = new Date(post.createdAt);

  return (
    <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
      {/* not fetched in advance: a feed has many of them */}
      <Link href={`/p/${post.id}`} prefetch={false} className="rounded-sm hover:underline">
        <time dateTime={post.createdAt} title={createdAt.toLocaleString(locale)}>
          {timeAgo(createdAt, now, locale)}
        </time>
      </Link>
      <PostMarks post={post} />
    </div>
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
