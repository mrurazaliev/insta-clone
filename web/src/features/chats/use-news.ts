'use client';

import { useEffect, useEffectEvent, useRef } from 'react';
import { useOnline } from '@/shared/lib/use-online';
import { useTabHidden } from '@/shared/lib/use-tab-hidden';
import { chatsApi, useLastNews } from './api';

const pause = 3000;

// Asks for news 3 seconds after the last answer, and at once when the tab is shown again or the internet
// returns (ADR-0016). It stands in the layout once, everything else reads the last answer.
export function useNews() {
  const [ask] = chatsApi.useLazyGetNewsQuery();
  const online = useOnline();
  const hidden = useTabHidden();
  const asking = online && !hidden;

  useEffect(() => {
    if (!asking) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    // a question that failed is asked again like any other
    const askAgain = async () => {
      await ask();
      if (!stopped) timer = setTimeout(askAgain, pause);
    };
    void askAgain();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [asking, ask]);
}

// Calls `catchUp` when something has changed in the chats. It says whether everything was read:
// what failed is tried again after the next answer, so nothing is missed.
export function useOnNews(catchUp: () => Promise<boolean>) {
  const { data, fulfilledTimeStamp } = useLastNews();
  // what is on the screen was asked for after this answer, so it holds these changes
  const known = useRef(data?.mark);
  const busy = useRef(false);

  const onAnswer = useEffectEvent(async (mark: number) => {
    if (busy.current || known.current === mark) return;
    busy.current = true;
    if (await catchUp()) known.current = mark;
    busy.current = false;
  });

  const mark = data?.mark;
  useEffect(() => {
    if (mark !== undefined) void onAnswer(mark);
  }, [mark, fulfilledTimeStamp]);
}
