import { useEffect, useEffectEvent, useState } from 'react';
import { useTabHidden } from '@/shared/lib/use-tab-hidden';
import { useMarkReadMutation, type Message } from '../api';

const pause = 3000;

// Tells the server how far the person has read: to the last message of the other one whose lower edge is
// on the screen of a visible tab. What was not saved is sent again until it is, without a word to the person.
export function useReadMark(scroller: React.RefObject<HTMLElement | null>, username: string, messages: Message[]) {
  const [markRead] = useMarkReadMutation();
  const hidden = useTabHidden();
  const [seen, setSeen] = useState(0);

  const look = useEffectEvent(() => {
    // the small window of chats can be open and not shown (chat-window.tsx)
    if (hidden || !scroller.current?.clientHeight) return;
    const { bottom } = scroller.current.getBoundingClientRect();
    const rows = scroller.current.querySelectorAll('li');
    // the rows stand in the order of the messages
    const last = messages.findLastIndex(
      ({ author }, i) => author === username && rows[i] && rows[i].getBoundingClientRect().bottom <= bottom + 1,
    );
    if (last >= 0) setSeen((before) => Math.max(before, messages[last]!.number));
  });

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const onLook = () => look();
    const observer = new ResizeObserver(onLook);
    observer.observe(element);
    element.addEventListener('scroll', onLook);
    onLook();
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', onLook);
    };
  }, [scroller, messages, hidden]);

  useEffect(() => {
    if (!seen) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;

    const save = async () => {
      const { error } = await markRead({ username, to: seen });
      if (error && !stopped) timer = setTimeout(save, pause);
    };
    void save();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [seen, username, markRead]);
}
