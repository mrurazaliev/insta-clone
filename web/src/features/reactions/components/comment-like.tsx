'use client';

import { Heart } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

// The heart at the right of a comment.
export function CommentLike({ liked, onPress }: { liked: boolean; onPress: () => void }) {
  const t = useT();
  const label = t(liked ? 'comment.unlike' : 'comment.like');

  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={onPress} className="shrink-0">
      <Heart aria-hidden className={cn('size-4', liked && 'fill-danger text-danger')} />
    </Button>
  );
}
