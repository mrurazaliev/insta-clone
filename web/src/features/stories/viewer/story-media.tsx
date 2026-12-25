'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { WakingMessage } from '@/shared/ui/waking-message';
import { storiesApi, type Links } from '../api';
import { StoryPicture } from '../story-frame';
import type { Shown } from './viewer-state';

type Props = {
  item: Shown;
  // false for the next Story, which only loads
  open: boolean;
  onLinks: (id: string, links: Links) => void;
  // which Story is open and has loaded, nothing when it is left
  onReady: (id?: string) => void;
};

// The file of one Story: it asks for the links when it is about to be loaded (ADR-0015).
export function StoryMedia({ item: { author, story, links }, open, onLinks, onReady }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const [step, setStep] = useState<'asking' | 'loading' | 'ready' | 'failed'>(links ? 'loading' : 'asking');
  const waking = useWaking(step === 'asking');
  const { id } = story;

  useEffect(() => {
    if (step !== 'asking') return;
    let isLeft = false;
    void dispatch(storiesApi.endpoints.getLinks.initiate(id, { forceRefetch: true, subscribe: false })).then(({ data, isError }) => {
      if (isLeft) return;
      if (isError || !data) return setStep('failed');
      onLinks(id, data);
      setStep('loading');
    });
    return () => {
      isLeft = true;
    };
  }, [step, id, dispatch, onLinks]);

  useEffect(() => {
    if (!open || step !== 'ready') return;
    onReady(id);
    return () => onReady();
  }, [open, step, id, onReady]);

  return (
    <div hidden={!open} data-state={step} className="absolute inset-0">
      {(step === 'asking' || step === 'loading') && <Skeleton className="absolute inset-0 rounded-none" />}
      {links && (step === 'loading' || step === 'ready') && (
        <StoryPicture src={links.file} alt={t('story.photo', { username: author })} onLoad={() => setStep('ready')} onError={() => setStep('failed')} />
      )}
      {waking && <WakingMessage className="absolute inset-0 flex items-center px-4" />}
      {step === 'failed' && (
        // a press beside the button still turns over
        <div role="alert" className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background px-4 text-center text-sm">
          <p>{t('story.failed')}</p>
          <Button onClick={() => setStep('asking')} className="pointer-events-auto">
            {t('action.retry')}
          </Button>
        </div>
      )}
    </div>
  );
}
