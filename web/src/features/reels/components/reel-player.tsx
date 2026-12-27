'use client';

import { Play } from 'lucide-react';
import { useState } from 'react';
import { useTabHidden } from '@/features/stories/viewer/use-progress';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { ReelVideo, type Playable } from './reel-video';

type Props = Playable & {
  cover: string;
  // how much to download: nothing, the cover only, or the video too
  load: 'nothing' | 'cover' | 'video';
  onScreen: boolean;
  paused: boolean;
  onPause: (paused: boolean) => void;
  muted: boolean;
  // an upright video fills the whole frame; another one is always seen whole
  fill?: boolean;
  // the triangle of a pause stands in a circle
  circled?: boolean;
};

// The cover, the video above it and a press that stops and starts it. It fills the frame it stands in.
export function ReelPlayer({ cover, load, onScreen, paused, onPause, muted, fill = false, circled = false, ...playable }: Props) {
  const t = useT();
  const tabHidden = useTabHidden();
  const [isUpright, setIsUpright] = useState(true);
  const fit = fill && isUpright ? 'object-cover' : 'object-contain';
  const label = t(paused ? 'story.play' : 'story.pause');

  return (
    <>
      {load !== 'nothing' && (
        // eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it
        <img
          src={cover}
          alt=""
          draggable={false}
          // the cover is a frame of the video
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => setIsUpright(naturalHeight > naturalWidth)}
          className={cn('absolute inset-0 size-full', fit)}
        />
      )}
      {/* before the video, so the error of the video lies above it */}
      <button
        type="button"
        aria-label={label}
        onClick={() => onPause(!paused)}
        className="absolute inset-0 z-1 flex items-center justify-center text-white outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset"
      >
        {paused && (
          <span className={cn('flex', circled && 'size-24 items-center justify-center rounded-full bg-black/60')}>
            <Play aria-hidden className={cn('fill-current', circled ? 'ml-1 size-10' : 'size-16 drop-shadow-lg')} />
          </span>
        )}
      </button>
      {load === 'video' && (
        <ReelVideo {...playable} playing={onScreen && !paused && !tabHidden} muted={muted} onRefused={() => onPause(true)} className={fit} />
      )}
    </>
  );
}
