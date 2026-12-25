import { useEffect, useRef, useState } from 'react';

// a finger that rests this long takes the photo, a quicker one scrolls the window
const hold = 300;
// a shorter move is only a click
const minMove = 6;

// Changes the order of a list by dragging. Every item has its number in `data-place`.
export function useDragOrder(onMove: (id: string, to: number) => void) {
  const [dragged, setDragged] = useState<string>();
  const stop = useRef(() => {});

  useEffect(() => () => stop.current(), []);

  const onPointerDown = (event: React.PointerEvent, id: string) => {
    if (!event.isPrimary || event.button !== 0) return;
    const { clientX, clientY } = event;
    const byFinger = event.pointerType === 'touch';
    const listeners = new AbortController();
    const { signal } = listeners;
    let dragging = false;

    const start = () => {
      dragging = true;
      setDragged(id);
    };
    const timer = byFinger ? setTimeout(start, hold) : undefined;
    const end = () => {
      clearTimeout(timer);
      listeners.abort();
      setDragged(undefined);
    };
    stop.current = end;

    const onPointerMove = (moved: PointerEvent) => {
      if (!moved.isPrimary) return;
      if (!dragging) {
        if (Math.hypot(moved.clientX - clientX, moved.clientY - clientY) < minMove) return;
        if (byFinger) return end();
        start();
      }
      const place = document.elementFromPoint(moved.clientX, moved.clientY)?.closest<HTMLElement>('[data-place]');
      if (place) onMove(id, Number(place.dataset.place));
    };

    // on the window: the item itself changes its place on the page meanwhile
    window.addEventListener('pointermove', onPointerMove, { signal });
    window.addEventListener('pointerup', end, { signal });
    window.addEventListener('pointercancel', end, { signal });
    // the browser must not scroll with a finger that holds a photo
    window.addEventListener('touchmove', (touch) => dragging && touch.preventDefault(), { signal, passive: false });
  };

  return { dragged, onPointerDown };
}
