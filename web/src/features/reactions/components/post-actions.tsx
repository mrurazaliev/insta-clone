'use client';

import { Heart, MessageCircle, Send } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { Post } from '@/features/posts/api';
import { RepostButton } from '@/features/reposts/components/repost-button';
import { SaveButton } from '@/features/saved/components/save-button';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button, buttonVariants } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { toggleLike } from '../api';
import { commentsId } from './comments-place';

// The heart and the two numbers under the photos of a post. In the feed the comments are a link to the post;
// where they are open already, `onComment` leads to the field, and the likes have a line of their own.
// On a Reel `onComments` opens them above the video, with the same numbers as in the feed.
type Props = { post: Post; onComment?: () => void; onComments?: () => void };

export function PostActions({ post, onComment, onComments }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const { sendPost } = useBetweenFeatures();
  const [error, setError] = useState<unknown>();
  const label = t(post.liked ? 'story.unlike' : 'story.like');
  const comments = t('comment.count', { n: post.comments });
  const likes = t('story.likes', { n: post.likes });
  const openerClass = cn(buttonVariants({ variant: 'ghost' }), 'gap-2 px-2 font-normal tabular-nums');
  const opener = (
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
        {onComment ? (
          <Button variant="ghost" size="icon" aria-label={comments} title={comments} onClick={onComment}>
            <MessageCircle aria-hidden className="size-6" />
          </Button>
        ) : (
          <>
            <span className="mr-2 tabular-nums">
              <span aria-hidden>{post.likes}</span>
              <span className="sr-only">{likes}</span>
            </span>
            {onComments ? (
              <button type="button" aria-label={comments} title={comments} onClick={onComments} className={openerClass}>
                {opener}
              </button>
            ) : (
              // not fetched in advance: a feed has many of them
              <Link href={`/p/${post.id}#${commentsId}`} prefetch={false} aria-label={comments} title={comments} className={openerClass}>
                {opener}
              </Link>
            )}
          </>
        )}
        <RepostButton post={post} onError={setError} />
        <Button variant="ghost" size="icon" aria-label={t('chat.sendPost')} title={t('chat.sendPost')} onClick={() => sendPost(post.id)}>
          <Send aria-hidden className="size-6" />
        </Button>
        <SaveButton post={post} onError={setError} />
      </div>
      {onComment && <p className="px-2 font-semibold">{likes}</p>}
      <ChangeError error={error} failed="error.send" gone="post.unavailable" />
    </div>
  );
}
