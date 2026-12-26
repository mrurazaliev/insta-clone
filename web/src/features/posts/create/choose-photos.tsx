'use client';

import { Images } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { photoTypes } from '@/shared/lib/photo-file';
import { Button } from '@/shared/ui/button';
import { FilesButton } from '@/shared/ui/files-button';

// `onReel` goes on to the window of a new Reel, while nothing would be lost here
type Props = { onFiles: (files: File[]) => void; reading: boolean; onReel?: () => void };

// The first step: choose files or drop them on the window.
export function ChoosePhotos({ onFiles, reading, onReel }: Props) {
  const t = useT();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <Images aria-hidden className="size-16 stroke-1" />
      <p className="text-lg">{t('create.drop')}</p>
      <FilesButton accept={photoTypes} multiple onFiles={onFiles} reading={reading}>
        {t('create.select')}
      </FilesButton>
      {onReel && (
        <Button variant="ghost" onClick={onReel}>
          {t('newReel.open')}
        </Button>
      )}
    </div>
  );
}
