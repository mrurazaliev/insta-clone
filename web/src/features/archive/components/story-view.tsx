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
import { useEraseArchiveStoryMutation, useGetArchiveStoryQuery } from '../api';

export function StoryView({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useT();
  const request = useGetArchiveStoryQuery(id);
  const [erase] = useEraseArchiveStoryMutation();
  const { run, state } = useChange();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<unknown>();
  const gone = errorData(request.error).code === 'not_found';

  const eraseNow = async () => {
    setError(undefined);
    const result = await run(() => erase(id));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <Dialog title={t('archive.story')} onClose={onClose}>
      {gone ? (
        <Message text={t('story.unavailable')}>
          <Button onClick={onClose}>{t('action.close')}</Button>
        </Message>
      ) : (
        <LoadState request={request}>
          {(story) => (
            <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto p-4">
              <div className="relative aspect-9/16 w-full max-w-sm overflow-hidden" style={{ backgroundColor: story.color ?? '#000' }}>
                {story.kind === 'video' ? (
                  <video src={story.links.file} poster={story.links.cover ?? undefined} controls className="size-full object-contain" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
                  <img src={story.links.file} alt={t('archive.story')} className="size-full object-contain" />
                )}
              </div>
              <p className="mt-3 text-sm">{t('story.seen', { n: story.views })}</p>
              <div className="mt-3 flex gap-2">
                <Button onClick={() => setAsking(true)}>{t('archive.erase')}</Button>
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
                  <ChangeError error={error} failed="archive.failed" gone="story.unavailable" />
                </Confirm>
              )}
            </div>
          )}
        </LoadState>
      )}
    </Dialog>
  );
}
