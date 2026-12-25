import { useEffect, useRef } from 'react';

// The browser is on its way back out of the step of a closed window, and has not reported it yet. All windows share
// the history, so they share this too: such a report closes none of them.
let leaving: Promise<void> | undefined;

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
      if (!entered.current || leaving) return;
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
    const addStep = () => {
      if (entered.current) window.history.pushState(null, '');
    };
    // the step of the window before it has to go first
    if (leaving) void leaving.then(addStep);
    else addStep();
  };

  // done when the step is gone: only then another page can be opened
  const leave = async () => {
    if (!entered.current) return;
    entered.current = false;
    // its own step was not even added
    if (leaving) return leaving;

    leaving = new Promise((resolve) => {
      // the windows have listened longer, so they hear the report before this
      const onLeft = () => {
        leaving = undefined;
        resolve();
      };
      window.addEventListener('popstate', onLeft, { once: true });
    });
    window.history.back();
    return leaving;
  };

  return { enter, leave };
}
