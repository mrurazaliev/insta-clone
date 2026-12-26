'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';

type State = { step: 'renewing' | 'failed' } | { step: 'loading' | 'ready'; link: string; isNew: boolean };

// what to play, whose it is and how to get a new link; without one the video cannot be shown
export type Playable = { author: string; link: string; renew: () => Promise<string | undefined> };

type Props = Playable & {
  playing: boolean;
  muted: boolean;
  // the browser does not let it play by itself
  onRefused: () => void;
  className: string;
};

// The video of a Reel or a post, it plays in a loop. A link works for 15 minutes: when it has expired, the video asks for
// a new one once and goes on from the same moment (012-AC26). It keeps its link when newer data comes, as photos do.
export function ReelVideo({ author, link: first, renew: getNewLink, playing, muted, onRefused, className }: Props) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  // where the video was when its link stopped working
  const stoppedAt = useRef(0);
  const [state, setState] = useState<State>({ step: 'loading', link: first, isNew: false });
  const refuse = useEffectEvent(onRefused);
  const isReady = state.step === 'ready';

  useEffect(() => {
    const element = video.current;
    if (!playing || !isReady || !element) return;
    element.play().catch((error: Error) => error.name === 'NotAllowedError' && refuse());
    return () => element.pause();
  }, [playing, isReady]);

  const renew = async () => {
    setState({ step: 'renewing' });
    const link = await getNewLink();
    setState(link ? { step: 'loading', link, isNew: true } : { step: 'failed' });
  };

  return (
    <div data-state={state.step} className="absolute inset-0">
      {'link' in state && (
        <video
          ref={video}
          src={state.link}
          aria-label={t('story.video', { username: author })}
          loop
          muted={muted}
          playsInline
          preload="auto"
          // not `loadeddata`: a phone does not load more until the video plays
          onLoadedMetadata={(event) => {
            if (stoppedAt.current) event.currentTarget.currentTime = stoppedAt.current;
            setState({ ...state, step: 'ready' });
          }}
          onError={(event) => {
            stoppedAt.current = event.currentTarget.currentTime || stoppedAt.current;
            if (state.isNew) setState({ step: 'failed' });
            else void renew();
          }}
          className={cn('size-full', className)}
        />
      )}
      {(state.step === 'loading' || state.step === 'renewing') && (
        <div aria-hidden className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </div>
      )}
      {state.step === 'failed' && (
        <div role="alert" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black px-4 text-center text-sm text-white">
          <p>{t('reel.failed')}</p>
          <Button onClick={renew}>{t('action.retry')}</Button>
        </div>
      )}
    </div>
  );
}
