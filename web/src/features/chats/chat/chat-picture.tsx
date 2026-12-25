'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { chatsApi, type Photo } from '../api';

const maxHeight = 320;

type Props = { messageId: string; author: string; photo: Photo };
type State = { step: 'shown'; link: string; isNew: boolean } | { step: 'renewing' | 'failed' };

// The whole photo of a message. Its place is kept while it loads, so the messages do not move.
// A link works for 15 minutes: when it has expired, the photo asks for a new one, once.
export function ChatPicture({ messageId, author, photo }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const [state, setState] = useState<State>({ step: 'shown', link: photo.link, isNew: false });
  const shape = photo.width / photo.height;

  const renew = async () => {
    setState({ step: 'renewing' });
    const { data } = await dispatch(chatsApi.endpoints.getMessage.initiate(messageId, { forceRefetch: true, subscribe: false }));
    setState(data?.photo ? { step: 'shown', link: data.photo.link, isNew: true } : { step: 'failed' });
  };

  if (state.step === 'failed') {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-muted px-4 py-6 text-center text-sm">
        <p>{t('chat.photoFailed')}</p>
        <Button onClick={renew}>{t('action.retry')}</Button>
      </div>
    );
  }

  return (
    <div
      style={{ width: Math.min(photo.width, maxHeight * shape), aspectRatio: shape }}
      className="max-w-full overflow-hidden rounded-2xl bg-muted"
    >
      {state.step === 'shown' && (
        // eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it
        <img
          loading="lazy"
          src={state.link}
          alt={t('chat.photoBy', { username: author })}
          draggable={false}
          onError={() => (state.isNew ? setState({ step: 'failed' }) : void renew())}
          className="size-full"
        />
      )}
    </div>
  );
}
