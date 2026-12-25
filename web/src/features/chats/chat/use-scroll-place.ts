import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Message } from '../api';

// so close to the end counts as the end
const nearly = 40;

// Keeps the place in the chat: at the end it follows new messages, and elsewhere nothing moves,
// whether something is added below or above.
export function useScrollPlace(messages: Message[]) {
  const scroller = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const before = useRef({ first: Infinity, height: 0 });
  const first = messages[0]?.number ?? Infinity;

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    if (atEnd.current) element.scrollTop = element.scrollHeight;
    // older messages stand above now, and all the others have moved down
    else if (first < before.current.first) element.scrollTop += element.scrollHeight - before.current.height;
    before.current = { first, height: element.scrollHeight };
  }, [messages, first]);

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
