'use client';

import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useEffectEvent, useRef, useState } from 'react';
import { BetweenFeaturesProvider, useBetweenFeatures } from '@/shared/lib/between-features';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import type { PanelHandle } from './panel';
import { Viewer } from './viewer';

// `message` when only the Story of this message is shown
type Opened = { author: string; fromRow?: boolean; message?: string };

const OpenViewer = createContext<(opened: Opened) => void>(() => {});

// Opens the Stories of this person. From the row of Home the next authors follow, from elsewhere nobody does.
export function useOpenStories(username: string, fromRow = false) {
  const open = useContext(OpenViewer);
  return () => open({ author: username, fromRow });
}

// The viewer above the page it was opened from.
export function ViewerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const others = useBetweenFeatures();
  const [opened, setOpened] = useState<Opened>();
  const viewer = useRef<PanelHandle>(null);
  const { enter, leave } = useBackGuard(() => {
    const mayClose = viewer.current?.tryClose() ?? true;
    if (mayClose) setOpened(undefined);
    return mayClose;
  });

  const open = (next: Opened) => {
    enter();
    setOpened(next);
  };

  const close = () => {
    setOpened(undefined);
    return leave();
  };

  const visit = async (href: string) => {
    await close();
    router.push(href);
  };

  return (
    <OpenViewer value={open}>
      <BetweenFeaturesProvider value={{ ...others, openStory: (message, author) => open({ author, message }) }}>{children}</BetweenFeaturesProvider>
      {opened && <Viewer ref={viewer} {...opened} onClose={close} onVisit={visit} />}
    </OpenViewer>
  );
}

// The viewer opened by a link. Whatever closes it leads to Home, «Back» too (010-AC56).
export function StoriesScreen({ username }: { username: string }) {
  const router = useRouter();
  const goHome = () => router.replace('/');
  const viewer = useRef<PanelHandle>(null);
  const { enter, leave } = useBackGuard(() => {
    if (viewer.current && !viewer.current.tryClose()) return false;
    // the router hears about «Back» after us and would open this page again
    setTimeout(goHome);
    return true;
  });

  const start = useEffectEvent(enter);
  useEffect(() => start(), []);

  const close = async () => {
    await leave();
    goHome();
  };

  const visit = async (href: string) => {
    await leave();
    router.push(href);
  };

  return <Viewer ref={viewer} author={username} isPage onClose={close} onVisit={visit} />;
}
