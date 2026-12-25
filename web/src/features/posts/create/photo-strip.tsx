import type { Photo } from './draft';

type Props = { photos: Photo[]; selected: string; onSelect: (id: string) => void };

// All photos of the post in their order. A click selects one.
export function PhotoStrip({ photos, selected, onSelect }: Props) {
  return (
    <ol className="grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-2">
      {photos.map((photo) => (
        <li key={photo.id}>
          <button
            type="button"
            aria-label={photo.name}
            aria-pressed={photo.id === selected}
            onClick={() => onSelect(photo.id)}
            className="block aspect-square w-full overflow-hidden rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-primary"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a photo in the memory of the browser */}
            <img src={photo.preview} alt="" draggable={false} className="size-full object-cover" />
          </button>
        </li>
      ))}
    </ol>
  );
}
