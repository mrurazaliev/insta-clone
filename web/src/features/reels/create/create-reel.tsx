'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useRef, useState } from 'react';
import { showNewPost, type Post } from '@/features/posts/api';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button, type ButtonProps } from '@/shared/ui/button';
import { ReelWindow, type ReelWindowHandle } from './reel-window';

const OpenWindow = createContext(() => {});

// Opens the window of a new Reel.
export const useOpenReelWindow = () => useContext(OpenWindow);

// The window of a new Reel, one for the whole site: the page of Reels and the window of a new post open it.
export function CreateReelProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const path = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const handle = useRef<ReelWindowHandle>(null);
  const { enter, leave } = useBackGuard(() => {
    const mayClose = handle.current?.tryClose() ?? true;
    if (mayClose) setIsOpen(false);
    return mayClose;
  });

  const open = () => {
    enter();
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    return leave();
  };

  // Home with the new Reel at the top (012-AC7)
  const onPublished = async (reel?: Post) => {
    if (reel) dispatch(showNewPost(reel));
    await close();
    if (path === '/') window.scrollTo(0, 0);
    else router.push('/');
  };

  return (
    <OpenWindow value={open}>
      {children}
      {isOpen && <ReelWindow ref={handle} onClose={close} onPublished={onPublished} />}
    </OpenWindow>
  );
}

export function CreateReelButton(props: ButtonProps) {
  const t = useT();
  const open = useOpenReelWindow();
  return (
    <Button onClick={open} {...props}>
      {t('newReel.open')}
    </Button>
  );
}
