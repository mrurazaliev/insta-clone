'use client';

import { Trash2 } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { FilesButton } from './choose-photos';
import type { Draft, DraftAction } from './draft';
import { PhotoStrip } from './photo-strip';

type Props = { draft: Draft; dispatch: (action: DraftAction) => void; onFiles: (files: File[]) => void; reading: boolean };

// The second step: what the photos look like and in which order they stand.
export function ArrangePhotos({ draft, dispatch, onFiles, reading }: Props) {
  const t = useT();
  const selected = draft.photos.find((photo) => photo.id === draft.selected)!;

  return (
    <>
      <PhotoStrip photos={draft.photos} selected={selected.id} onSelect={(id) => dispatch({ type: 'selected', id })} />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('create.remove')}
          title={t('create.remove')}
          onClick={() => dispatch({ type: 'removed', id: selected.id })}
        >
          <Trash2 aria-hidden className="size-5" />
        </Button>
        <FilesButton variant="ghost" onFiles={onFiles} reading={reading}>
          {t('create.add')}
        </FilesButton>
      </div>
    </>
  );
}
