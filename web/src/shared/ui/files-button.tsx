'use client';

import { useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, type ButtonProps } from './button';

type Props = ButtonProps & {
  // types of files that the dialog offers
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  // the chosen files are being read
  reading: boolean;
};

// A button that opens the choice of files of the device.
export function FilesButton({ accept, multiple, onFiles, reading, children, ...props }: Props) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple={multiple}
        hidden
        accept={accept}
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
