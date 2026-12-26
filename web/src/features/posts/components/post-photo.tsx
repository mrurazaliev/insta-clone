'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { postsApi, type Post } from '../api';

type State =
  | { step: 'waiting' | 'renewing' | 'failed' }
  | { step: 'loading' | 'shown'; link: string; isNew: boolean };

// One photo in the place that is kept for it. A link works for 15 minutes: when it has expired, the photo asks for a new one.
export function PostPhoto({ post, index, load }: { post: Post; index: number; load: boolean }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const [state, setState] = useState<State>({ step: 'waiting' });

  // The photo keeps this link even when newer data comes: a new link would download it again (plan 005, D9).
  if (load && state.step === 'waiting') setState({ step: 'loading', link: post.photos[index]!, isNew: false });

  const renew = async () => {
    setState({ step: 'renewing' });
    const { data } = await dispatch(postsApi.endpoints.getNewLinks.initiate(post.id, { forceRefetch: true, subscribe: false }));
    const link = data?.photos[index];
    setState(link ? { step: 'loading', link, isNew: true } : { step: 'failed' });
  };

  return (
    <div data-state={state.step} className="relative size-full bg-muted">
      {/* silent: there are many photos on a page */}
      {!['shown', 'failed'].includes(state.step) && (
        <div aria-hidden className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </div>
      )}
      {'link' in state && (
        // eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it
        <img
          src={state.link}
          alt={post.alts[index] || t('post.photo', { n: index + 1, total: post.photos.length, username: post.author })}
          draggable={false}
          onLoad={() => setState({ ...state, step: 'shown' })}
          onError={() => (state.isNew ? setState({ step: 'failed' }) : void renew())}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {state.step === 'failed' && (
        <div role="alert" className="flex size-full flex-col items-center justify-center gap-3 px-4 text-center text-sm">
          <p>{t('post.photoFailed')}</p>
          <Button onClick={renew}>{t('action.retry')}</Button>
        </div>
      )}
    </div>
  );
}
