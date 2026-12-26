'use client';

import { ChevronDown } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { isTooLong, maxAlt, textLength } from '@/shared/lib/text-rules';

type Props = {
  ref: React.Ref<HTMLDetailsElement>;
  // the photos in their order, with a small picture of each; a video among them has no text
  photos: { key: string; picture: React.ReactNode; alt: string; isVideo: boolean }[];
  readOnly: boolean;
  onChange: (index: number, alt: string) => void;
};

// Opens the texts at the first one that is too long.
export function showLongAlt(texts: HTMLDetailsElement | null) {
  if (!texts) return;
  texts.open = true;
  texts.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
}

// What each photo shows, for those who cannot see it. Closed at first: most authors write only a caption.
export function AltTexts({ ref, photos, readOnly, onChange }: Props) {
  const t = useT();
  if (photos.every(({ isVideo }) => isVideo)) return null;

  return (
    <details ref={ref} className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        {t('post.alt')}
        <ChevronDown aria-hidden className="size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <p className="py-1 text-sm text-muted-foreground">{t('post.altHint')}</p>
      <ol className="flex flex-col gap-3">
        {photos.map(({ key, picture, alt, isVideo }, index) => {
          if (isVideo) return null;
          const tooLong = isTooLong(alt, maxAlt);
          return (
            <li key={key} className="flex gap-3">
              <div className="relative size-16 shrink-0 overflow-hidden rounded-md">{picture}</div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <textarea
                  rows={2}
                  aria-label={t('post.altOf', { n: index + 1 })}
                  aria-invalid={tooLong}
                  value={alt}
                  readOnly={readOnly}
                  onChange={(event) => onChange(index, event.target.value)}
                  className="w-full resize-none rounded-lg border bg-muted px-3 py-2 text-base outline-none read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
                />
                {tooLong && (
                  <p role="alert" className="text-sm text-danger">
                    {t('post.altLong', { n: textLength(alt) })}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
