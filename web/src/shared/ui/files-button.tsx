'use client';

import { useRef } from 'react';
import { Button, type ButtonProps } from './button';
import { Spinner } from './spinner';

type Props = ButtonProps & {
  // types of files that the dialog offers
  accept: string;
  multiple?: boolean;
  // a phone opens its camera instead
  capture?: boolean;
  onFiles: (files: File[]) => void;
  // the chosen files are being read
  reading: boolean;
};

// A button that opens the choice of files of the device.
export function FilesButton({ accept, multiple, capture, onFiles, reading, children, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple={multiple}
        hidden
        accept={accept}
        capture={capture && 'environment'}
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          // otherwise the same file cannot be chosen again
          event.target.value = '';
        }}
      />
      <Button {...props} aria-busy={reading} onClick={() => input.current?.click()}>
        {children}
      </Button>
      {reading && <Spinner className="size-5" />}
    </>
  );
}
