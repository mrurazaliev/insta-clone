'use client';

import { Heart } from 'lucide-react';
import type { Post } from '@/features/posts/api';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { toggleLike } from '../api';

export function LikeButton({ post, onError }: { post: Post; onError: (error: unknown) => void }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const label = t(post.liked ? 'story.unlike' : 'story.like');

  const press = async () => {
    onError(undefined);
    onError(await dispatch(toggleLike(post)));
  };

  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={press}>
      <Heart aria-hidden className={cn('size-6', post.liked && 'fill-danger text-danger')} />
    </Button>
  );
}
