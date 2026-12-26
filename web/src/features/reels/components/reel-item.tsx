'use client';

import Link from 'next/link';
import { useEffect, useEffectEvent } from 'react';
import type { Post } from '@/features/posts/api';
import { PostCaption } from '@/features/posts/components/post-caption';
import { PostMarks } from '@/features/posts/components/post-marks';
import { PostOptions } from '@/features/posts/components/post-options';
import { PostActions } from '@/features/reactions/components/post-actions';
import { useMuted } from '@/features/stories/viewer/use-sound';
import { Avatar } from '@/shared/ui/avatar';
import { isForPage } from './keys';
import { ReelPlayer } from './reel-player';
import { ReelSound } from './reel-sound';
import { usePaused } from './use-paused';
import { usePlayable } from './use-playable';

type Props = { post: Post; load: 'nothing' | 'cover' | 'video'; onScreen: boolean; onComments: () => void };

// One Reel of the section, as high as the screen. What is written on it is light on dark in both themes.
export function ReelItem({ post, load, onScreen, onComments }: Props) {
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
      className="relative mx-auto h-full w-full snap-start snap-always on-video overflow-hidden bg-black text-white md:aspect-9/16 md:w-auto"
    >
      <ReelPlayer {...playable} load={load} onScreen={onScreen} paused={paused} onPause={setPaused} muted={muted} className="object-contain" />
      <div className="absolute inset-x-0 bottom-0 z-2 bg-black/60 pb-1 text-sm">
        <div className="flex h-12 items-center justify-between gap-2 pr-1 pl-3">
          <h2 className="min-w-0 font-semibold">
            <Link href={`/${post.author}`} prefetch={false} className="flex items-center gap-2 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-white">
              <Avatar username={post.author} link={post.authorAvatar} className="size-8" />
              <span className="truncate">{post.author}</span>
            </Link>
          </h2>
          <PostOptions post={post} />
        </div>
        {post.caption && (
          <div className="max-h-[30dvh] overflow-y-auto px-3">
            <PostCaption text={post.caption} folded />
          </div>
        )}
        <p className="flex flex-wrap gap-x-3 px-3 pt-1 text-xs empty:hidden">
          <PostMarks post={post} />
        </p>
        <div className="flex items-start justify-between">
          <PostActions post={post} onComments={onComments} />
          <div className="mt-1 flex h-10 items-center pr-1">
            <ReelSound hasSound={post.video!.hasSound} />
          </div>
        </div>
      </div>
    </article>
  );
}
