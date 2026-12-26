'use client';

import { useRef, useState } from 'react';
import type { Post } from '@/features/posts/api';
import type { Near } from '@/features/posts/components/photo-carousel';
import { useMuted } from '@/features/stories/viewer/use-sound';
import { ratios } from '@/shared/lib/photo-shapes';
import { ReelPlayer } from './reel-player';
import { ReelSound } from './reel-sound';
import { useMostVisible } from './use-most-visible';
import { usePaused } from './use-paused';
import { usePlayable } from './use-playable';

type Props = {
  post: Post;
  near: Near;
  // in the feed videos have no sound
  silent?: boolean;
  // never higher than the box around it, as photos (photo-carousel.tsx)
  fit?: boolean;
};

// A Reel where a post has its photos. Among several on a page only the one that is seen best plays (012-AC22).
export function ReelInPost({ post, near, silent = false, fit }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const isBest = useMostVisible(frame);
  const [wasBest, setWasBest] = useState(false);
  const [paused, setPaused] = usePaused(isBest);
  const playable = usePlayable(post);
  const [muted] = useMuted();
  if (isBest && !wasBest) setWasBest(true);

  const ratio = ratios[post.shape];
  const width = fit ? `min(100cqw, 100cqh * ${ratio})` : undefined;
  const load = wasBest ? 'video' : near === 'far' ? 'nothing' : 'cover';

  return (
    <div ref={frame} className="relative mx-auto on-video overflow-hidden bg-black text-white" style={{ aspectRatio: ratio, width }}>
      <ReelPlayer {...playable} load={load} onScreen={isBest} paused={paused} onPause={setPaused} muted={silent || muted} className="object-cover" />
      {!silent && (
        <div className="absolute right-2 bottom-2 z-2 rounded-lg bg-black/60">
          <ReelSound hasSound={post.video!.hasSound} />
        </div>
      )}
    </div>
  );
}
