import { useRef } from 'react';

// One sending at a time. A successful one is never repeated: the page is about to change (002-AC47).
export function useSendOnce() {
  const sent = useRef(false);

  return async (send: () => Promise<boolean>) => {
    if (sent.current) return;
    sent.current = true;
    sent.current = await send();
  };
}
