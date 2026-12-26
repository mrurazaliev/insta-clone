'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import { Circle } from '@/features/stories/tray/circle';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { useTabHidden } from '@/shared/lib/use-tab-hidden';
import { useGetWaitingQuery, type Waiting } from '../api';
import { InstantViewer } from './instant-viewer';

// The authors of Instants that were not opened, above the chats. If they could not be loaded, nothing is said:
// the list of chats below says it, and they are asked for again with the next look at the tab.
export function WaitingInstants() {
  const t = useT();
  const { data: authors = [], refetch } = useGetWaitingQuery();
  // the viewer keeps its own copy: what was opened leaves the row at once
  const [opened, setOpened] = useState<Waiting>();
  const { enter, leave } = useBackGuard(() => {
    setOpened(undefined);
    return true;
  });

  const hidden = useTabHidden();
  const lookAgain = useEffectEvent(() => void refetch());
  useEffect(() => {
    if (hidden) return () => lookAgain();
  }, [hidden]);

  const close = () => {
    setOpened(undefined);
    void leave();
  };

  return (
    <>
      {authors.length > 0 && (
        <ul aria-label={t('instant.list')} className="flex gap-2 overflow-x-auto px-4 py-2">
          {authors.map((author) => (
            <li key={author.username} className="relative">
              <Circle
                username={author.username}
                avatar={author.avatar}
                text={author.username}
                label={t('instant.waiting', { username: author.username, n: author.instants.length })}
                ring
                onClick={() => {
                  enter();
                  setOpened(author);
                }}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute top-0 right-0 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-bold text-background"
              >
                {author.instants.length}
              </span>
            </li>
          ))}
        </ul>
      )}
      {opened && <InstantViewer {...opened} onClose={close} />}
    </>
  );
}
