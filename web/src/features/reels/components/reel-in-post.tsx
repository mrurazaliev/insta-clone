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

type Props = {
  post: Post;
  near: Near;
  // in the feed videos have no sound
  silent?: boolean;
};

// A Reel where a post has its photos. Among several on a page only the one that is seen best plays (012-AC22).
export function ReelInPost({ post, near, silent = false }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const isBest = useMostVisible(frame);
  const [wasBest, setWasBest] = useState(false);
  const [paused, setPaused] = usePaused(isBest);
  const [muted] = useMuted();
  if (isBest && !wasBest) setWasBest(true);

  const load = wasBest ? 'video' : near === 'far' ? 'nothing' : 'cover';

  return (
    <div ref={frame} className="relative on-video overflow-hidden bg-black text-white" style={{ aspectRatio: ratios[post.shape] }}>
      <ReelPlayer post={post} load={load} onScreen={isBest} paused={paused} onPause={setPaused} muted={silent || muted} className="object-cover" />
      {!silent && (
        <div className="absolute right-2 bottom-2 z-2 rounded-lg bg-black/60">
          <ReelSound post={post} />
        </div>
      )}
    </div>
  );
}
