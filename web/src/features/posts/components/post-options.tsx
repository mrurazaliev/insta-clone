'use client';

import { Ellipsis } from 'lucide-react';
import { useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';
import type { Post } from '../api';
import { useClosePost } from './post-window';
import { usePostWindows, type WindowKind } from './post-windows';

// «…» on one's own post.
export function PostOptions({ post }: { post: Post }) {
  const t = useT();
  const windows = usePostWindows();
  const closePost = useClosePost();
  const chosen = useRef<WindowKind>(undefined);

  const choose = (kind: WindowKind) => {
    chosen.current = kind;
    windows.prepare();
  };

  // the menu has closed and gives the focus back to «…», so the window will return it there too
  const openChosen = () => {
    if (chosen.current) windows.open(post, chosen.current, closePost);
    chosen.current = undefined;
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('post.options')}
        title={t('post.options')}
        className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'shrink-0' })}
      >
        <Ellipsis aria-hidden className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onCloseAutoFocus={openChosen}>
        <DropdownMenuItem onSelect={() => choose('edit')}>{t('post.edit')}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => choose('delete')} className="text-danger">
          {t('action.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
