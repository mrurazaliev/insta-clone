import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useCamera } from '@/shared/lib/use-camera';
import { Button } from './button';
import { Dialog } from './dialog';
import { Spinner } from './spinner';

const forFinger = 'h-11 md:h-9';

// Takes a photo with the camera of a computer and gives it away as a file.
export function CameraWindow({ onDone, onClose }: { onDone: (file: File) => void; onClose: () => void }) {
  const t = useT();
  const { state, take, again } = useCamera();
  const video = useRef<HTMLVideoElement>(null);
  // the first picture has come
  const [isReady, setIsReady] = useState(false);
  const { step } = state;
  const button = useRef<HTMLButtonElement>(null);

  // until then it is disabled and cannot have the focus
  useEffect(() => {
    if (isReady) button.current?.focus();
  }, [isReady]);

  return (
    <Dialog title={t('camera.photo')} centred onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-4">
        <div className="flex aspect-video max-h-[60dvh] w-full items-center justify-center overflow-hidden rounded-lg bg-muted">
          {step === 'asking' && <Spinner />}
          {step === 'on' && (
            <video
              ref={(element) => {
                video.current = element;
                // set once more, even the same one would load anew, and for a moment there would be nothing to take
                if (element && element.srcObject !== state.stream) element.srcObject = state.stream;
              }}
              autoPlay
              muted
              playsInline
              aria-label={t('camera.picture')}
              onLoadedData={() => setIsReady(true)}
              // as in a mirror; the photo is as others see it
              className="size-full -scale-x-100 object-contain"
            />
          )}
          {step === 'taken' && (
            // eslint-disable-next-line @next/next/no-img-element -- it was made in this browser a moment ago
            <img src={state.link} alt={t('camera.taken')} className="size-full object-contain" />
          )}
          {step === 'off' && (
            <p role="alert" className="p-4 text-center text-sm">
              {t(`camera.${state.problem}`)}
            </p>
          )}
        </div>
        <div className="flex min-h-11 gap-2">
          {step === 'on' && (
            <Button ref={button} disabled={!isReady} onClick={() => take(video.current!)} className={forFinger}>
              {t('camera.take')}
            </Button>
          )}
          {step === 'taken' && (
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  setIsReady(false);
                  again();
                }}
                className={`bg-muted ${forFinger}`}
              >
                {t('camera.again')}
              </Button>
              <Button autoFocus onClick={() => onDone(state.file)} className={forFinger}>
                {t('camera.done')}
              </Button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
