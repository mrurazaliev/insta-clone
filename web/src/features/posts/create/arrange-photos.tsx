'use client';

import { ArrowLeft, ArrowRight, Trash2, type LucideIcon } from 'lucide-react';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { FilesButton } from '@/shared/ui/files-button';
import { ratios, type Shape } from '@/shared/lib/photo-shapes';
import { keepInFrame, maxZoom } from '@/shared/lib/crop';
import { CropFrame, frameSize } from './crop-frame';
import { CroppedPhoto } from './cropped-photo';
import type { Draft, DraftAction } from './draft';
import { PhotoStrip } from './photo-strip';
import { slideTypes } from './read-photo';

type Props = { draft: Draft; dispatch: (action: DraftAction) => void; onFiles: (files: File[]) => void; reading: boolean };

const shapes = Object.keys(ratios) as Shape[];

// The second step: the shape of the post, the part of each photo in the frame, and the order.
export function ArrangePhotos({ draft, dispatch, onFiles, reading }: Props) {
  const t = useT();
  const { photos, shape } = draft;
  const place = photos.findIndex((photo) => photo.id === draft.selected);
  const photo = photos[place]!;
  const { id, crop } = photo;

  return (
    <>
      <fieldset className="flex justify-center gap-2">
        <legend className="sr-only">{t('create.shape')}</legend>
        {shapes.map((item) => (
          <label
            key={item}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-muted has-checked:bg-muted has-focus-visible:ring-2 has-focus-visible:ring-ring"
          >
            <input
              type="radio"
              name="shape"
              checked={item === shape}
              onChange={() => dispatch({ type: 'shaped', shape: item })}
              className="sr-only"
            />
            {t(`create.${item}`)}
          </label>
        ))}
      </fieldset>

      {photo.video ? (
        <div role="group" aria-label={photo.name} style={frameSize(shape)} className="relative mx-auto shrink-0">
          <CroppedPhoto photo={photo} shape={shape} />
        </div>
      ) : (
        <>
          <CropFrame photo={photo} shape={shape} onCrop={(changed) => dispatch({ type: 'cropped', id, crop: changed })} />

          <label className="flex items-center gap-3 text-sm">
            {t('create.zoom')}
            <input
              type="range"
              min={1}
              max={maxZoom}
              step={0.01}
              value={crop.zoom}
              onChange={(event) =>
                dispatch({ type: 'cropped', id, crop: keepInFrame(photo, ratios[shape], { ...crop, zoom: Number(event.target.value) }) })
              }
              className="min-w-0 flex-1 accent-primary"
            />
          </label>
        </>
      )}

      <div className="flex flex-wrap items-center gap-1">
        <PhotoAction icon={ArrowLeft} name="create.earlier" disabled={place === 0} onClick={() => dispatch({ type: 'moved', id, to: place - 1 })} />
        <PhotoAction
          icon={ArrowRight}
          name="create.later"
          disabled={place === photos.length - 1}
          onClick={() => dispatch({ type: 'moved', id, to: place + 1 })}
        />
        <PhotoAction icon={Trash2} name={photo.video ? 'create.removeVideo' : 'create.remove'} onClick={() => dispatch({ type: 'removed', id })} />
        <FilesButton accept={slideTypes} multiple variant="ghost" onFiles={onFiles} reading={reading}>
          {t('create.add')}
        </FilesButton>
      </div>

      <PhotoStrip draft={draft} dispatch={dispatch} />
    </>
  );
}

type ActionProps = { icon: LucideIcon; name: TextKey; disabled?: boolean; onClick: () => void };

// An icon that does something with the selected photo.
function PhotoAction({ icon: Icon, name, disabled = false, onClick }: ActionProps) {
  const t = useT();

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t(name)}
      title={t(name)}
      // not `disabled`: the focus would be lost at the first and the last place
      aria-disabled={disabled}
      onClick={() => !disabled && onClick()}
      className="aria-disabled:opacity-50"
    >
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}
