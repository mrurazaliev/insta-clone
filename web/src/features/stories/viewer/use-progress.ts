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

// The same for a video, which is played here: it goes and stands still together with its bar.
export function useVideoProgress(video: HTMLVideoElement | undefined, running: boolean, onEnd: () => void, onRefused: () => void) {
  const [share, setShare] = useState(0);
  const end = useEffectEvent(onEnd);

  // a video that is opened again starts from the beginning
  useEffect(() => {
    if (!video) return;
    video.currentTime = 0;
    const onEnded = () => end();
    video.addEventListener('ended', onEnded);
    return () => video.removeEventListener('ended', onEnded);
  }, [video]);

  useEffect(() => {
    if (!video || !running) return;
    // a browser that saves power can refuse; a pause that comes too early is an error here too
    video.play().catch((error: DOMException) => {
      if (error.name === 'NotAllowedError') onRefused();
    });
    let frame = requestAnimationFrame(function follow() {
      setShare(video.currentTime / video.duration || 0);
      frame = requestAnimationFrame(follow);
    });
    return () => {
      cancelAnimationFrame(frame);
      video.pause();
    };
  }, [video, running, onRefused]);

  return share;
}

function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

// True while another tab is open.
export const useTabHidden = () =>
  useSyncExternalStore(subscribe, () => document.visibilityState === 'hidden', () => false);
