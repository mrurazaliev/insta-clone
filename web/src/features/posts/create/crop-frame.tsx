'use client';

import { useRef } from 'react';
import { ratios, type Shape } from '@/shared/lib/photo-shapes';
import { move, type Crop } from '@/shared/lib/crop';
import { CroppedPhoto } from './cropped-photo';
import type { Photo } from './draft';

type Props = { photo: Photo; shape: Shape; onCrop: (crop: Crop) => void };

// how far one press of an arrow key moves the photo, in shares of the frame
const step = 0.05;
const arrows: Record<string, [right: number, down: number]> = {
  ArrowLeft: [-step, 0],
  ArrowRight: [step, 0],
  ArrowUp: [0, -step],
  ArrowDown: [0, step],
};

// never higher than half of the window, so that the buttons are seen too
export const frameSize = (shape: Shape) => ({ aspectRatio: ratios[shape], width: `min(100%, ${45 * ratios[shape]}dvh)` });

// The photo as it will be in the post. It is moved with the mouse, a finger or the arrow keys.
export function CropFrame({ photo, shape, onCrop }: Props) {
  const ratio = ratios[shape];
  // where the pointer was last
  const last = useRef<{ x: number; y: number }>(null);

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!last.current || !event.isPrimary) return;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    onCrop(move(photo, ratio, photo.crop, (event.clientX - last.current.x) / width, (event.clientY - last.current.y) / height));
    last.current = { x: event.clientX, y: event.clientY };
  };

  const end = () => {
    last.current = null;
  };

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={photo.name}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        last.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(event) => {
        const arrow = arrows[event.key];
        if (!arrow) return;
        event.preventDefault();
        onCrop(move(photo, ratio, photo.crop, ...arrow));
      }}
      style={frameSize(shape)}
      className="relative mx-auto shrink-0 cursor-grab touch-none overflow-hidden bg-muted outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
    >
      <CroppedPhoto photo={photo} shape={shape} />
    </div>
  );
}
