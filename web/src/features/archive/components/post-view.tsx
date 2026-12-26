'use client';

import { useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { Dialog } from '@/shared/ui/dialog';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { useEraseArchivePostMutation, useGetArchivePostQuery, useRestoreArchivePostMutation } from '../api';

export function PostView({ id, kind, onClose }: { id: string; kind: 'posts' | 'reels'; onClose: () => void }) {
  const t = useT();
  const request = useGetArchivePostQuery({ id, kind });
  const [restore] = useRestoreArchivePostMutation();
  const [erase] = useEraseArchivePostMutation();
  const { run, state } = useChange();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<unknown>();

  if (errorData(request.error).code === 'not_found') {
    return (
      <Message text={t('post.unavailable')}>
        <Button onClick={onClose}>{t('action.close')}</Button>
      </Message>
    );
  }

  const restoreNow = async () => {
    setError(undefined);
    const result = await run(() => restore({ id, kind }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  const eraseNow = async () => {
    setError(undefined);
    const result = await run(() => erase({ id, kind }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <LoadState request={request}>
      {(post) => (
        <Dialog wide title={kind === 'reels' ? t('archive.reels') : t('archive.posts')} locked={state !== 'idle'} onClose={onClose}>
          <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col gap-3 overflow-y-auto p-4">
            {post.photos.map((photo, n) => (
              // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
              <img key={photo} src={photo} alt={post.alts[n] || t('post.photo', { n: n + 1, total: post.photos.length, username: post.author })} className="w-full" />
            ))}
            {post.video && <video src={post.video.link} controls className="w-full" />}
            <ChangeError error={error} failed="archive.failed" gone="post.unavailable" />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void restoreNow()} disabled={state !== 'idle'}>
                {t('archive.restore')}
              </Button>
              <Button variant="ghost" onClick={() => setAsking(true)}>
                {t('archive.erase')}
              </Button>
            </div>
          </div>
          {asking && (
            <Confirm
              question={t('archive.eraseQuestion')}
              action={t('archive.erase')}
              locked={state === 'sending'}
              waiting={state === 'waiting'}
              onConfirm={() => void eraseNow()}
              onCancel={() => setAsking(false)}
            >
              <ChangeError error={error} failed="archive.failed" gone="post.unavailable" />
            </Confirm>
          )}
        </Dialog>
      )}
    </LoadState>
  );
}
