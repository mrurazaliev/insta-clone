'use client';

import { Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { postsApi, type Post } from '@/features/posts/api';
import { useTabHidden } from '@/features/stories/viewer/use-progress';
import { useMuted } from '@/features/stories/viewer/use-sound';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';

type Links = { video: string; cover?: string };

type State = {
  step: 'waiting' | 'loading' | 'shown' | 'renewing' | 'failed';
  links?: Links;
  renewedAt?: number;
};

// a link works for 15 minutes; a new one that fails earlier is another trouble
const linkLife = 14 * 60_000;

const onControl = (target: EventTarget | null) => target instanceof Element && target.closest('button, a, input, textarea, [role=dialog], [role=menu]') !== null;

type Props = {
  post: Post;
  // has the time come to download it
  load: boolean;
  // is it the one that plays
  open: boolean;
  // the space bar works on the whole page, not only on the video
  withSpace?: boolean;
  className?: string;
};

// The video of a Reel with its sound and pause. The parent gives the size.
export function ReelPlayer({ post, load, open, withSpace, className }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const video = useRef<HTMLVideoElement>(null);
  // where the video stopped when its link expired
  const stoppedAt = useRef(0);
  const [state, setState] = useState<State>({ step: 'waiting' });
  const [paused, setPaused] = useState(false);
  const [muted, toggleMuted] = useMuted();
  const tabHidden = useTabHidden();
  const { step, links } = state;

  // It keeps these links even when newer data comes: new ones would download it again (plan 005, D9).
  if (load && step === 'waiting') setState({ ...state, step: 'loading', links: links ?? { video: post.video!.link, cover: post.photos[0] } });
  // far from the screen it holds no video (plan 012, D8)
  if (!load && (step === 'loading' || step === 'shown')) setState({ ...state, step: 'waiting' });
  // a pause is about what is on the screen
  if (!open && paused) setPaused(false);

  const running = open && step === 'shown' && !paused && !tabHidden;
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (!running) return element.pause();
    // the browser may refuse to play with sound
    element.play().catch((error: DOMException) => error.name === 'NotAllowedError' && setPaused(true));
  }, [running]);

  const onSpace = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== ' ' || event.defaultPrevented || onControl(event.target)) return;
    event.preventDefault();
    if (!event.repeat) setPaused(!paused);
  });
  const hasSpace = open && withSpace;
  useEffect(() => {
    if (!hasSpace) return;
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [hasSpace]);

  const renew = async () => {
    setState({ ...state, step: 'renewing' });
    const { data } = await dispatch(postsApi.endpoints.getNewVideo.initiate(post.id, { forceRefetch: true, subscribe: false }));
    setState(data ? { step: 'loading', links: data, renewedAt: Date.now() } : { ...state, step: 'failed' });
  };

  const onError = () => {
    stoppedAt.current = video.current?.currentTime ?? 0;
    if (state.renewedAt && Date.now() - state.renewedAt < linkLife) setState({ ...state, step: 'failed' });
    else void renew();
  };

  const onLoaded = () => {
    if (stoppedAt.current) video.current!.currentTime = stoppedAt.current;
    stoppedAt.current = 0;
    setState({ ...state, step: 'shown' });
  };

  const label = t(paused ? 'story.play' : 'story.pause');

  return (
    <div data-state={step} className={cn('relative size-full overflow-hidden bg-black text-white scheme-dark', className)}>
      {links && step !== 'failed' && (
        <video
          // the one that is not needed any more stops its download
          key={step === 'waiting' ? 'cover' : links.video}
          ref={video}
          src={step === 'waiting' ? undefined : links.video}
          poster={links.cover}
          aria-label={t('story.video', { username: post.author })}
          preload="auto"
          loop
          muted={muted}
          playsInline
          // not `loadeddata`: a phone does not load more until the video plays
          onLoadedMetadata={onLoaded}
          onError={onError}
          className="absolute inset-0 size-full object-contain"
        />
      )}
      {open && (step === 'loading' || step === 'renewing') && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </div>
      )}
      {step === 'shown' && (
        <button
          type="button"
          aria-label={label}
          title={label}
          onClick={() => setPaused(!paused)}
          className="absolute inset-0 flex items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          {paused && (
            <span className="rounded-full bg-black/60 p-4">
              <Play aria-hidden className="size-8" />
            </span>
          )}
        </button>
      )}
      {step === 'failed' && (
        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center text-sm">
          <p>{t('reel.failed')}</p>
          <Button onClick={renew}>{t('action.retry')}</Button>
        </div>
      )}
      {post.video!.hasSound ? (
        <button
          type="button"
          aria-label={t(muted ? 'story.unmute' : 'story.mute')}
          title={t(muted ? 'story.unmute' : 'story.mute')}
          onClick={toggleMuted}
          className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'absolute top-3 right-3 rounded-full bg-black/60 hover:bg-black/80' })}
        >
          {muted ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}
        </button>
      ) : (
        <span className="absolute top-3 right-3 rounded-full bg-black/60 px-3 py-2 text-xs">{t('reel.noSound')}</span>
      )}
    </div>
  );
}
