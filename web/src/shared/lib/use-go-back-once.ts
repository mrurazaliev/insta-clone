import { useEffect, useRef } from 'react';

// For a window that is a step in the history. Pressed twice, it goes back once. The person may stay because of
// an unsent text, then it works again.
export function useGoBackOnce() {
  const isLeaving = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      isLeaving.current = false;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return () => {
    if (isLeaving.current) return;
    isLeaving.current = true;
    window.history.back();
  };
}
