'use client';

import { useEffect, useRef, useState } from 'react';
import { visiblePart } from '@/shared/lib/crop';
import { loadImage } from '@/shared/lib/photo-file';
import { applyLook } from '@/shared/lib/photo-look';
import { ratios, type Shape } from '@/shared/lib/photo-shapes';
import type { Photo } from './draft';

// a slider has to be smooth on a phone too
const maxWidth = 600;

// The part of the photo in the frame with its filter and settings, as they will be in the post. It fills its parent.
export function LookedPhoto({ photo, shape }: { photo: Photo; shape: Shape }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { preview, look, crop, width, height } = photo;
  const [image, setImage] = useState<HTMLImageElement>();

  useEffect(() => {
    let gone = false;
    // a photo that was read once is read again, so a failure would only leave it without the look
    loadImage(preview).then((loaded) => gone || setImage(loaded), () => {});
    return () => {
      gone = true;
    };
  }, [preview]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d', { willReadFrequently: true });
    if (!image || !context) return;
    const ratio = ratios[shape];
    // the crop is counted in the pixels of the file, and this copy is smaller
    const scale = image.naturalWidth / width;
    const part = visiblePart({ width, height }, ratio, crop);
    const { canvas: sheet } = context;
    sheet.width = Math.max(1, Math.round(Math.min(maxWidth, sheet.clientWidth * window.devicePixelRatio)));
    sheet.height = Math.max(1, Math.round(sheet.width / ratio));
    // the same white under a transparent photo as in the file
    context.fillStyle = '#fff';
    context.fillRect(0, 0, sheet.width, sheet.height);
    context.drawImage(image, part.x * scale, part.y * scale, part.width * scale, part.height * scale, 0, 0, sheet.width, sheet.height);
    applyLook(context, look);
  }, [image, look, crop, width, height, shape]);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
