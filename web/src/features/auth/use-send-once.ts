import { useEffect, useRef } from 'react';

type Request<T> = Promise<T> & { abort: () => void };

// One sending at a time. A successful one is never repeated: the page is about to change (002-AC47).
// A form that is still waiting for the server is not sent after its screen was left (003-AC16).
export function useSendOnce() {
  const sent = useRef(false);
  const request = useRef<Request<unknown>>(null);

  useEffect(() => () => request.current?.abort(), []);

  return async <T>(send: () => Request<T>, accepted: (result: T) => boolean) => {
    if (sent.current) return;
    sent.current = true;
    const sending = send();
    request.current = sending;
    sent.current = accepted(await sending);
  };
}
