import { useEffect, useRef } from 'react';

// An open window is a step in the history of the browser, so «Back» closes the window and not the page (plan 005, D8).
// Call `enter` in the click that opens the window and `leave` when it closes in another way than «Back».
// `onBack` returns true when the window may close.
export function useBackGuard(onBack: () => boolean) {
  const latest = useRef(onBack);
  const entered = useRef(false);

  useEffect(() => {
    latest.current = onBack;
  });

  useEffect(() => {
    const onPopState = () => {
      if (!entered.current) return;
      entered.current = false;
      if (latest.current()) return;
      // the window stays: put its step back
      entered.current = true;
      window.history.pushState(null, '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const enter = () => {
    entered.current = true;
    window.history.pushState(null, '');
  };

  // done when the step is gone: only then another page can be opened
  const leave = () =>
    new Promise<void>((resolve) => {
      if (!entered.current) return resolve();
      entered.current = false;
      window.addEventListener('popstate', () => resolve(), { once: true });
      window.history.back();
    });

  return { enter, leave };
}
