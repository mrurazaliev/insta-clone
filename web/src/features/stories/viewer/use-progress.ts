import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';

// How much of the time has passed, from 0 to 1. Only the time when it is running counts.
export function useProgress(running: boolean, duration: number, onEnd: () => void) {
  const [passed, setPassed] = useState(0);
  const isOver = passed >= duration;
  const end = useEffectEvent(onEnd);

  useEffect(() => {
    if (!running || isOver) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function count(now) {
      // the first frame can have begun before this effect
      const step = Math.max(now - last, 0);
      last = now;
      setPassed((time) => time + step);
      frame = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, isOver]);

  useEffect(() => {
    if (isOver) end();
  }, [isOver]);

  return Math.min(passed / duration, 1);
}

function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

// True while another tab is open.
export const useTabHidden = () =>
  useSyncExternalStore(subscribe, () => document.visibilityState === 'hidden', () => false);
