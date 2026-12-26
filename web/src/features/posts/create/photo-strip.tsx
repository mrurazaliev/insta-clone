'use client';

import { Clapperboard } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { ratios } from '@/shared/lib/photo-shapes';
import { CroppedPhoto } from './cropped-photo';
import type { Draft, DraftAction } from './draft';
import { useDragOrder } from './use-drag-order';

// All photos and videos of the post in their order. A click selects one, dragging changes the order.
export function PhotoStrip({ draft, dispatch }: { draft: Draft; dispatch: (action: DraftAction) => void }) {
  const { dragged, onPointerDown } = useDragOrder((id, to) => dispatch({ type: 'moved', id, to }));

  return (
    <ol className="grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-2">
      {draft.photos.map((photo, place) => (
        <li key={photo.id} data-place={place} className={cn(photo.id === dragged && 'opacity-50')}>
          <button
            type="button"
            aria-label={photo.name}
            aria-pressed={photo.id === draft.selected}
            onClick={() => dispatch({ type: 'selected', id: photo.id })}
            onPointerDown={(event) => onPointerDown(event, photo.id)}
            // the menu that a phone opens when a photo is held
            onContextMenu={(event) => event.preventDefault()}
            style={{ aspectRatio: ratios[draft.shape] }}
            className="relative block w-full overflow-hidden rounded-md outline-none select-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-primary"
          >
            <CroppedPhoto photo={photo} shape={draft.shape} />
            {photo.video && <Clapperboard aria-hidden className="absolute top-1 right-1 size-4 text-white drop-shadow" />}
          </button>
        </li>
      ))}
    </ol>
  );
}
