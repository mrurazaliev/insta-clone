import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Message } from '../api';

// so close to the end counts as the end
const nearly = 40;

// Keeps the place in the chat: at the end it follows new messages, one's own new message leads to the end,
// and otherwise nothing moves,
// whether something is added below or above.
export function useScrollPlace(messages: Message[]) {
  const scroller = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const before = useRef({ first: Infinity, last: 0, height: 0 });
  const first = messages[0]?.number ?? Infinity;
  const newest = messages.at(-1);
  const last = newest?.number ?? 0;
  // only one's own messages have it
  const isOwn = !!newest?.requestId;

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    if (atEnd.current || (isOwn && last > before.current.last)) element.scrollTop = element.scrollHeight;
    // older messages stand above now, and all the others have moved down
    else if (first < before.current.first) element.scrollTop += element.scrollHeight - before.current.height;
    before.current = { first, last, height: element.scrollHeight };
  }, [messages, first, last, isOwn]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const onScroll = () => {
      atEnd.current = element.scrollHeight - element.scrollTop - element.clientHeight < nearly;
      before.current.height = element.scrollHeight;
    };
    // the field below grows, or the window changes its size
    const observer = new ResizeObserver(() => {
      if (atEnd.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    element.addEventListener('scroll', onScroll);
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', onScroll);
    };
  }, []);

  return scroller;
}
