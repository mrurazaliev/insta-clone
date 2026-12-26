'use client';

import { useId } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { filterNames, isPlain, plain, settingStarts, type Look, type Setting } from '@/shared/lib/photo-look';
import { ratios } from '@/shared/lib/photo-shapes';
import { Button } from '@/shared/ui/button';
import { frameSize } from './crop-frame';
import { CroppedPhoto } from './cropped-photo';
import type { Draft, DraftAction } from './draft';
import { PhotoStrip } from './photo-strip';

type Props = { draft: Draft; dispatch: (action: DraftAction) => void };

const settings = Object.keys(settingStarts) as Setting[];

// The third step: a filter and the settings, each photo has its own. A video stays as it is.
export function ChooseLook({ draft, dispatch }: Props) {
  const t = useT();
  const { shape } = draft;
  const photo = draft.photos.find(({ id }) => id === draft.selected)!;
  const { look } = photo;
  const change = (changed: Partial<Look>) => dispatch({ type: 'looked', id: photo.id, look: { ...look, ...changed } });

  return (
    <>
      <div role="group" aria-label={photo.name} style={frameSize(shape)} className="relative mx-auto shrink-0 overflow-hidden bg-muted">
        <CroppedPhoto photo={photo} shape={shape} />
      </div>

      {!photo.video && (
        <>
          <fieldset className="min-w-0">
            <legend className="pb-2 text-sm font-semibold">{t('look.filters')}</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {filterNames.map((filter) => (
                <label
                  key={filter}
                  className="flex cursor-pointer flex-col items-center gap-1 rounded-lg p-1.5 text-center text-xs hover:bg-muted has-checked:bg-muted has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring"
                >
                  <input type="radio" name="filter" checked={look.filter === filter} onChange={() => change({ filter })} className="sr-only" />
                  <span aria-hidden style={{ aspectRatio: ratios[shape] }} className="relative block w-full overflow-hidden rounded-md">
                    <CroppedPhoto photo={{ ...photo, look: { ...plain, filter } }} shape={shape} />
                  </span>
                  {t(`filter.${filter}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex min-w-0 flex-col gap-3">
            <legend className="pb-2 text-sm font-semibold">{t('look.settings')}</legend>
            {settings.map((name) => (
              <Slider key={name} label={t(`setting.${name}`)} min={settingStarts[name]} value={look[name]} onChange={(value) => change({ [name]: value })} />
            ))}
          </fieldset>

          {/* not `disabled`: the focus would be lost when it is pressed */}
          <Button variant="ghost" aria-disabled={isPlain(look)} onClick={() => change(plain)} className="self-center aria-disabled:opacity-50">
            {t('look.reset')}
          </Button>
        </>
      )}

      <PhotoStrip draft={draft} dispatch={dispatch} />
    </>
  );
}

type SliderProps = { label: string; min: number; value: number; onChange: (value: number) => void };

function Slider({ label, min, value, onChange }: SliderProps) {
  const id = useId();

  return (
    <div className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3 text-sm">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={100}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-w-0 accent-primary"
      />
      {/* a screen reader says the number of the slider itself */}
      <span aria-hidden className="text-right tabular-nums">
        {value}
      </span>
    </div>
  );
}
