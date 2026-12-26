'use client';

import { Repeat2 } from 'lucide-react';
import type { Post } from '@/features/posts/api';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { toggleRepost } from '../api';

// The button and the number of reposts. One's own publication has only the number (014-AC3).
export function RepostButton({ post, onError }: { post: Post; onError: (error: unknown) => void }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const label = t(post.reposted ? 'repost.undo' : 'repost.make');

  const press = async () => {
    onError(undefined);
    onError(await dispatch(toggleRepost(post)));
  };

  return (
    <>
      {post.own ? (
        <Repeat2 aria-hidden className="mx-2 size-6" />
      ) : (
        <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={press}>
          <Repeat2 aria-hidden className={cn('size-6', post.reposted && 'text-link')} strokeWidth={post.reposted ? 2.75 : 2} />
        </Button>
      )}
      <span className="mr-2 tabular-nums">
        <span aria-hidden>{post.reposts}</span>
        <span className="sr-only">{t('repost.count', { n: post.reposts })}</span>
      </span>
    </>
  );
}
