'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useRef, useState } from 'react';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { useAppDispatch } from '@/shared/store/hooks';
import { hidePost, type Post } from '../api';
import { DeletePost } from './delete-post';
import { EditCaption } from './edit-caption';

export type WindowKind = 'edit' | 'delete';

// What a window of a post tells its owner when «Back» is pressed: may it close now?
export type WindowHandle = { tryClose: () => boolean };

// `prepare` is called in the click that chooses a window, `open` when the window has to appear
type PostWindows = { prepare: () => void; open: (post: Post, kind: WindowKind) => void };

const Windows = createContext<PostWindows>({ prepare: () => {}, open: () => {} });

export const usePostWindows = () => useContext(Windows);

// The windows of one's own posts. They stand above the pages: a list that is asked for again
// can lose a post, and the text written in its window must not be lost with it (005-AC59, 005-AC77).
export function PostWindowsProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const path = usePathname();
  // `path` is the page the window was opened on
  const [opened, setOpened] = useState<{ post: Post; kind: WindowKind; path: string }>();
  const handle = useRef<WindowHandle>(null);
  const { enter, leave } = useBackGuard(() => {
    const mayClose = handle.current?.tryClose() ?? true;
    if (mayClose) setOpened(undefined);
    return mayClose;
  });

  const open = (post: Post, kind: WindowKind) => setOpened({ post, kind, path });
  // a window does not follow to another page
  if (opened && opened.path !== path) setOpened(undefined);

  const close = () => {
    setOpened(undefined);
    void leave();
  };

  // The post no longer exists. On its own page the window stays until the page is left,
  // so the focus goes to the content of the next one (005-AC70).
  const onGone = async (id: string) => {
    const left = leave();
    dispatch(hidePost(id));
    await left;
    if (path === `/p/${id}`) router.replace('/');
    else setOpened(undefined);
  };

  return (
    <Windows value={{ prepare: enter, open }}>
      {children}
      {opened?.kind === 'edit' && (
        <EditCaption ref={handle} post={opened.post} onClose={close} onGone={() => onGone(opened.post.id)} />
      )}
      {opened?.kind === 'delete' && (
        <DeletePost ref={handle} id={opened.post.id} onClose={close} onGone={() => onGone(opened.post.id)} />
      )}
    </Windows>
  );
}
