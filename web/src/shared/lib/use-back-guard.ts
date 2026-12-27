import { useEffect, useRef, useState } from 'react';

// The browser is on its way back out of the step of a closed window, and has not reported it yet. All windows share
// the history, so they share this too: such a report closes none of them.
let leaving: Promise<void> | undefined;

// The windows that are open, one above another: «Back» closes only the last one.
const openWindows: object[] = [];
// one press closes one window, although all of them hear it
const heard = new WeakSet<Event>();
const forget = (window: object) => {
  if (openWindows.includes(window)) openWindows.splice(openWindows.indexOf(window), 1);
};

// An open window is a step in the history of the browser, so «Back» closes the window and not the page (plan 005, D8).
// Call `enter` in the click that opens the window and `leave` when it closes in another way than «Back».
// `onBack` returns true when the window may close.
export function useBackGuard(onBack: () => boolean) {
  const latest = useRef(onBack);
  const entered = useRef(false);
  const [self] = useState(() => ({}));

  useEffect(() => {
    latest.current = onBack;
  });

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      if (!entered.current || leaving || openWindows.at(-1) !== self || heard.has(event)) return;
      heard.add(event);
      entered.current = false;
      if (latest.current()) return forget(self);
      // the window stays: put its step back
      entered.current = true;
      window.history.pushState(null, '');
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      forget(self);
    };
  }, [self]);

  const enter = () => {
    entered.current = true;
    forget(self);
    openWindows.push(self);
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
    forget(self);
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
