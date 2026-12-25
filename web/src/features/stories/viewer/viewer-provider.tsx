'use client';

import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useEffectEvent, useState } from 'react';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { Viewer } from './viewer';

type Opened = { author: string; fromRow: boolean };

const OpenViewer = createContext<(opened: Opened) => void>(() => {});

// Opens the Stories of this person. From the row of Home the next authors follow, from elsewhere nobody does.
export function useOpenStories(username: string, fromRow = false) {
  const open = useContext(OpenViewer);
  return () => open({ author: username, fromRow });
}

// The viewer above the page it was opened from.
export function ViewerProvider({ children }: { children: React.ReactNode }) {
  const [opened, setOpened] = useState<Opened>();
  const { enter, leave } = useBackGuard(() => {
    setOpened(undefined);
    return true;
  });

  const open = (next: Opened) => {
    enter();
    setOpened(next);
  };

  const close = () => {
    setOpened(undefined);
    void leave();
  };

  return (
    <OpenViewer value={open}>
      {children}
      {opened && <Viewer {...opened} onClose={close} />}
    </OpenViewer>
  );
}

// The viewer opened by a link. Whatever closes it leads to Home, «Back» too (010-AC56).
export function StoriesScreen({ username }: { username: string }) {
  const router = useRouter();
  const goHome = () => router.replace('/');
  const { enter, leave } = useBackGuard(() => {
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

  return <Viewer author={username} isPage onClose={close} />;
}
