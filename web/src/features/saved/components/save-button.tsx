'use client';

import { Bookmark } from 'lucide-react';
import type { Post } from '@/features/posts/api';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { toggleSave } from '../api';

// It stands at the end of the row of buttons.
export function SaveButton({ post, onError }: { post: Post; onError: (error: unknown) => void }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const label = t(post.saved ? 'saved.undo' : 'saved.make');

  const press = async () => {
    onError(undefined);
    onError(await dispatch(toggleSave(post)));
  };

  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={press} className="ml-auto">
      <Bookmark aria-hidden className={cn('size-6', post.saved && 'fill-current')} />
    </Button>
  );
}
