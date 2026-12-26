'use client';

import { useEffect, useEffectEvent } from 'react';
import type { Post } from '@/features/posts/api';
import { useMuted } from '@/features/stories/viewer/use-sound';
import { cn } from '@/shared/lib/utils';
import { isForPage } from './keys';
import { ReelActions } from './reel-actions';
import { ReelAuthor } from './reel-author';
import { ReelPlayer } from './reel-player';
import { ReelSound } from './reel-sound';
import { usePaused } from './use-paused';
import { usePlayable } from './use-playable';

type Props = { post: Post; load: 'nothing' | 'cover' | 'video'; onScreen: boolean; commented: boolean; onComments: () => void };

// One Reel of the section, as high as the screen, light on dark in both themes. A phone has everything over the video,
// a wider screen beside it. With the comments open (`commented`) it leaves room for their card.
export function ReelItem({ post, load, onScreen, commented, onComments }: Props) {
  const playable = usePlayable(post);
  const [muted] = useMuted();
  const [paused, setPaused] = usePaused(onScreen);

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    // a button that has the focus is pressed with the same key
    if (event.key !== ' ' || !isForPage(event) || (event.target as Element).closest('button, a')) return;
    event.preventDefault();
    setPaused(!paused);
  });

  useEffect(() => {
    if (!onScreen) return;
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onScreen]);

  return (
    <article
      inert={!onScreen}
      className={cn(
        'relative h-full w-full snap-start snap-always on-video overflow-hidden bg-black text-white transition-[padding] duration-300 motion-reduce:transition-none md:grid md:grid-cols-[minmax(7.5rem,1fr)_minmax(0,calc((100dvh-2rem)*9/16))_minmax(7.5rem,1fr)] md:items-center md:gap-x-4',
        commented
          ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,calc((100dvh-2rem)*9/16))_minmax(4.5rem,1fr)] lg:pr-[26rem]'
          : 'xl:grid-cols-[minmax(16rem,1fr)_minmax(0,calc((100dvh-2rem)*9/16))_minmax(16rem,1fr)]',
      )}
    >
      <div className="relative h-full md:col-start-2 md:aspect-9/16 md:h-auto">
        <div className="absolute inset-0 overflow-hidden md:rounded-lg">
          <ReelPlayer {...playable} load={load} onScreen={onScreen} paused={paused} onPause={setPaused} muted={muted} circled />
        </div>
        {/* at the bottom are the buttons of a phone */}
        <div className="absolute top-3 right-3 z-3 rounded-full bg-black/60 md:top-auto md:bottom-3">
          <ReelSound hasSound={post.video!.hasSound} className="max-md:size-11" />
        </div>
        {/* over the video, and from xl at its left */}
        <div
          className={cn(
            'absolute inset-x-0 bottom-0 z-2 bg-black/60 py-2 pr-16 pl-3 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-12 before:bg-linear-to-t before:from-black/60 md:rounded-b-lg xl:right-full xl:left-auto xl:mr-4 xl:w-56 xl:bg-transparent xl:p-0 xl:before:hidden',
            commented && 'xl:hidden',
          )}
        >
          <ReelAuthor post={post} mayFollow={!post.own && load === 'video'} />
        </div>
      </div>
      <div className="absolute right-1 bottom-2 z-2 md:static md:col-start-3 md:self-end md:justify-self-start md:pb-6">
        <ReelActions post={post} onComments={onComments} />
      </div>
    </article>
  );
}
