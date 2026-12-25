import { useEffect, useRef, useState } from 'react';
import { useWaking } from '@/shared/lib/use-waking';
import { useWakeMutation } from './account-api';

type Answer<T> = { data?: T; error?: unknown };

// A change of something on the server, in two steps: the wait for a sleeping server and the sending itself.
// While it waits it can be cancelled, and then it is never done later (005-AC85).
export function useChange() {
  const [wake] = useWakeMutation();
  const [state, setState] = useState<'idle' | 'waiting' | 'sending'>('idle');
  const current = useRef<AbortController>(null);
  const wait = useRef<ReturnType<typeof wake>>(null);
  const waking = useWaking(state === 'waiting');

  useEffect(() => () => wait.current?.abort(), []);

  // One at a time. Comes back with nothing when another one is still running or this one was cancelled.
  const run = async <T>(send: (signal: AbortSignal) => Promise<Answer<T>>): Promise<Answer<T> | undefined> => {
    if (current.current) return;
    const { signal } = (current.current = new AbortController());

    setState('waiting');
    wait.current = wake();
    let result: Answer<T> = { error: (await wait.current).error };
    wait.current = null;
    if (!result.error && !signal.aborted) {
      setState('sending');
      result = await send(signal);
    }

    current.current = null;
    setState('idle');
    return signal.aborted ? undefined : result;
  };

  const cancel = () => {
    current.current?.abort();
    wait.current?.abort();
  };

  return { run, cancel, state, waking };
}
