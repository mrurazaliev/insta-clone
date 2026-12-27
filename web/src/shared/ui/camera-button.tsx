'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { Button, type ButtonProps } from './button';
import { CameraWindow } from './camera-window';
import { FilesButton } from './files-button';

type Props = Omit<ButtonProps, 'onClick'> & { onFiles: (files: File[]) => void };

// Takes a photo: with the camera of the device where a finger points, elsewhere in a window with the web camera.
export function CameraButton({ onFiles, ...props }: Props) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const { enter, leave } = useBackGuard(() => {
    setIsOpen(false);
    return true;
  });
  const name = { title: t('camera.photo'), 'aria-label': t('camera.photo') };

  const close = () => {
    setIsOpen(false);
    return leave();
  };

  return (
    <>
      <span className="hidden pointer-coarse:contents">
        <FilesButton accept="image/*" capture onFiles={onFiles} reading={false} {...name} {...props} />
      </span>
      <span className="contents pointer-coarse:hidden">
        <Button
          {...name}
          {...props}
          onClick={() => {
            enter();
            setIsOpen(true);
          }}
        />
      </span>
      {isOpen && (
        <CameraWindow
          onClose={() => void close()}
          onDone={async (file) => {
            // the step of the window goes first: a chosen photo holds the page
            await close();
            onFiles([file]);
          }}
        />
      )}
    </>
  );
}
