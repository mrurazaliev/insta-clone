'use client';

import { Ellipsis } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { useAppDispatch } from '@/shared/store/hooks';
import { buttonVariants } from '@/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';
import { hidePost, type Post } from '../api';
import { DeletePost } from './delete-post';
import { EditCaption } from './edit-caption';

// What a window of a post tells its owner when «Back» is pressed: may it close now?
export type WindowHandle = { tryClose: () => boolean };

// «…» on one's own post, with the windows that it opens.
export function PostOptions({ post }: { post: Post }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const isPostPage = usePathname() === `/p/${post.id}`;
  const chosen = useRef<'edit' | 'delete'>(undefined);
  const [opened, setOpened] = useState<'edit' | 'delete'>();
  const handle = useRef<WindowHandle>(null);
  const { enter, leave } = useBackGuard(() => {
    const mayClose = handle.current?.tryClose() ?? true;
    if (mayClose) setOpened(undefined);
    return mayClose;
  });

  const choose = (item: 'edit' | 'delete') => {
    chosen.current = item;
    enter();
  };

  // the menu has closed and gives the focus back to «…», so the window will return it there too
  const openChosen = () => {
    setOpened(chosen.current);
    chosen.current = undefined;
  };

  const close = () => {
    setOpened(undefined);
    void leave();
  };

  // The post no longer exists. Its window goes away together with it.
  const onGone = async () => {
    const left = leave();
    dispatch(hidePost(post.id));
    await left;
    if (isPostPage) router.replace('/');
  };

  return (
    <>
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
      {opened === 'edit' && <EditCaption ref={handle} post={post} onClose={close} onGone={onGone} />}
      {opened === 'delete' && <DeletePost ref={handle} id={post.id} onClose={close} onGone={onGone} />}
    </>
  );
}
