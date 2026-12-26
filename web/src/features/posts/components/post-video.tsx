'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ReelPlayer } from '@/features/reels/components/reel-player';
import { ReelSound } from '@/features/reels/components/reel-sound';
import { useMostVisible } from '@/features/reels/components/use-most-visible';
import { usePaused } from '@/features/reels/components/use-paused';
import { useMuted } from '@/features/stories/viewer/use-sound';
import { useAppDispatch } from '@/shared/store/hooks';
import { postsApi, type Post } from '../api';

type Props = {
  post: Post;
  index: number;
  // whether to download the cover; the video itself waits until it is seen
  load: boolean;
  isOpen: boolean;
  // in the feed videos have no sound
  silent: boolean;
};

// A slide with a video. It plays while it is open and is seen best of all videos on the page.
export function PostVideo({ post, index, load, isOpen, silent }: Props) {
  const dispatch = useAppDispatch();
  const frame = useRef<HTMLDivElement>(null);
  const isBest = useMostVisible(frame);
  const onScreen = isOpen && isBest;
  const [wasOnScreen, setWasOnScreen] = useState(false);
  const [paused, setPaused] = usePaused(onScreen);
  const [muted] = useMuted();
  if (onScreen && !wasOnScreen) setWasOnScreen(true);
  const video = post.videos[index]!;

  // the space, when the focus is on the whole carousel; the button of the video hears its own
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== ' ' || event.target !== frame.current?.closest('[role=group]')) return;
    event.preventDefault();
    setPaused(!paused);
  });

  useEffect(() => {
    if (!onScreen) return;
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onScreen]);

  const renew = async () => {
    const { data } = await dispatch(postsApi.endpoints.getNewLinks.initiate(post.id, { forceRefetch: true, subscribe: false }));
    return data?.videos[index]?.link;
  };

  return (
    <div ref={frame} className="relative size-full on-video overflow-hidden bg-black text-white">
      <ReelPlayer
        author={post.author}
        cover={post.photos[index]!}
        link={video.link}
        renew={renew}
        load={wasOnScreen ? 'video' : load ? 'cover' : 'nothing'}
        onScreen={onScreen}
        paused={paused}
        onPause={setPaused}
        muted={silent || muted}
        className="object-contain"
      />
      {!silent && (
        <div className="absolute right-2 bottom-2 z-2 rounded-lg bg-black/60">
          <ReelSound hasSound={video.hasSound} />
        </div>
      )}
    </div>
  );
}
