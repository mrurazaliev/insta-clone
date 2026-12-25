'use client';

import { Heart, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { Post } from '@/features/posts/api';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button, buttonVariants } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { toggleLike } from '../api';
import { commentsId } from './comments-place';

// The heart and the two numbers under the photos of a post.
// `onComments` opens the comments in place; without it the number leads to the page of the post.
export function PostActions({ post, onComments }: { post: Post; onComments?: () => void }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const [error, setError] = useState<unknown>();
  const label = t(post.liked ? 'story.unlike' : 'story.like');
  const comments = t('comment.count', { n: post.comments });
  const commentsClass = cn(buttonVariants({ variant: 'ghost' }), 'gap-2 px-2 font-normal tabular-nums');
  const commentsContent = (
    <>
      <MessageCircle aria-hidden className="size-6" />
      {post.comments}
    </>
  );

  const press = async () => {
    setError(undefined);
    setError(await dispatch(toggleLike(post)));
  };

  return (
    <div className="px-1 pt-1 text-sm">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={press}>
          <Heart aria-hidden className={cn('size-6', post.liked && 'fill-danger text-danger')} />
        </Button>
        <span className="mr-2 tabular-nums">
          <span aria-hidden>{post.likes}</span>
          <span className="sr-only">{t('story.likes', { n: post.likes })}</span>
        </span>
        {onComments ? (
          <button type="button" aria-label={comments} title={comments} onClick={onComments} className={commentsClass}>
            {commentsContent}
          </button>
        ) : (
          // not fetched in advance: a feed has many of them
          <Link href={`/p/${post.id}#${commentsId}`} prefetch={false} aria-label={comments} title={comments} className={commentsClass}>
            {commentsContent}
          </Link>
        )}
      </div>
      <ChangeError error={error} failed="error.send" gone="post.unavailable" />
    </div>
  );
}
