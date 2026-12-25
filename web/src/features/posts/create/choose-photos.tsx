'use client';

import { Images } from 'lucide-react';
import { useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, type ButtonProps } from '@/shared/ui/button';

type Props = { onFiles: (files: File[]) => void; reading: boolean };

// The first step: choose files or drop them on the window.
export function ChoosePhotos({ onFiles, reading }: Props) {
  const t = useT();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <Images aria-hidden className="size-16 stroke-1" />
      <p className="text-lg">{t('create.drop')}</p>
      <FilesButton onFiles={onFiles} reading={reading}>
        {t('create.select')}
      </FilesButton>
    </div>
  );
}

// A button that opens the choice of files of the device.
export function FilesButton({ onFiles, reading, children, ...props }: Props & ButtonProps) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          // otherwise the same file cannot be chosen again
          event.target.value = '';
        }}
      />
      <Button {...props} aria-busy={reading} onClick={() => input.current?.click()}>
        {children}
      </Button>
      {reading && <span role="status" aria-label={t('loading')} className="size-5 animate-spin rounded-full border-2 border-muted border-t-primary" />}
    </>
  );
}
