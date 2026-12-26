'use client';

import { Ellipsis } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import type { Post } from '../api';
import { useClosePost } from './post-window';
import { useOpenPostMenu } from './post-windows';

// «…» on every post. Its menu is a window (post-menu.tsx).
export function PostOptions({ post }: { post: Post }) {
  const t = useT();
  const openMenu = useOpenPostMenu();
  const closePost = useClosePost();

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-haspopup="dialog"
      aria-label={t('post.options')}
      title={t('post.options')}
      onClick={() => openMenu(post, closePost)}
      className="shrink-0"
    >
      <Ellipsis aria-hidden className="size-5" />
    </Button>
  );
}
