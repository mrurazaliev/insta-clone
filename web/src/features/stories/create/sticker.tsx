import { useEffect, useRef } from 'react';
import type { Mention } from '../api';
import { nameTag, Sticker } from '../story-frame';
import { keepInside, type Place } from './sticker-place';

type Props = {
  mention: Mention;
  // it has just been added, so the arrow keys move it at once
  isNew: boolean;
  onMove: (place: Place) => void;
};

// how far one press of an arrow key moves the sticker, in % of the frame
const step = 2;
const arrows: Record<string, [right: number, down: number]> = {
  ArrowLeft: [-step, 0],
  ArrowRight: [step, 0],
  ArrowUp: [0, -step],
  ArrowDown: [0, step],
};

// A sticker of a new Story. It is moved with the mouse, a finger or the arrow keys.
export function MovableSticker({ mention, isNew, onMove }: Props) {
  const sticker = useRef<HTMLDivElement>(null);
  // from the pointer to the centre of the sticker, in pixels
  const grip = useRef<Place>(null);

  useEffect(() => {
    if (isNew) sticker.current?.focus();
  }, [isNew]);

  const moveTo = (sticker: HTMLElement, { x, y }: Place) => {
    const frame = sticker.parentElement!.getBoundingClientRect();
    const { width, height } = sticker.getBoundingClientRect();
    onMove(keepInside({ x, y }, { width: (width / frame.width) * 100, height: (height / frame.height) * 100 }));
  };

  const end = () => {
    grip.current = null;
  };

  return (
    <Sticker
      ref={sticker}
      mention={mention}
      role="group"
      tabIndex={0}
      aria-label={nameTag(mention.username)}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
        grip.current = { x: left + width / 2 - event.clientX, y: top + height / 2 - event.clientY };
      }}
      onPointerMove={(event) => {
        if (!grip.current || !event.isPrimary) return;
        const frame = event.currentTarget.parentElement!.getBoundingClientRect();
        moveTo(event.currentTarget, {
          x: ((event.clientX + grip.current.x - frame.left) / frame.width) * 100,
          y: ((event.clientY + grip.current.y - frame.top) / frame.height) * 100,
        });
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(event) => {
        const arrow = arrows[event.key];
        if (!arrow) return;
        event.preventDefault();
        moveTo(event.currentTarget, { x: mention.x + arrow[0], y: mention.y + arrow[1] });
      }}
      className="pointer-events-auto cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
    />
  );
}
