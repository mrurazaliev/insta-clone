'use client';

import { useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { centred } from '@/shared/lib/crop';
import { cutPhoto } from '@/shared/lib/cut-photo';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { openPhoto, type PhotoProblem } from '@/shared/lib/photo-file';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useChangeAvatarMutation, type Profile } from '../api';

const texts: Record<string, TextKey | undefined> = {
  connection_lost: 'error.connectionLost',
  too_many_requests: 'error.tooManyRequests',
};

type Props = { profile: Profile; disabled: boolean; busy: boolean; onBusy: (busy: boolean) => void };

// The avatar in the form of the profile. A chosen photo is saved at once, its middle square stays.
export function AvatarField({ profile, disabled, busy, onBusy }: Props) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [changeAvatar] = useChangeAvatarMutation();
  const { run, waking } = useChange();
  // why the chosen file does not suit
  const [refused, setRefused] = useState<{ file: string; reason: PhotoProblem }>();
  // the photo that was not sent, to send it again
  const [unsent, setUnsent] = useState<{ file: File; photo: Blob; error: unknown }>();

  const send = async (file: File, photo: Blob) => {
    const error = (await run(() => changeAvatar(photo)))?.error;
    const { code, reason } = errorData(error);
    if (code === 'photo_rejected' && reason) setRefused({ file: file.name, reason });
    else if (error) setUnsent({ file, photo, error });
  };

  const start = async (work: () => Promise<void>) => {
    setRefused(undefined);
    setUnsent(undefined);
    onBusy(true);
    await work();
    onBusy(false);
  };

  const choose = (file: File) =>
    start(async () => {
      const photo = await cutMiddle(file);
      if (typeof photo === 'string') setRefused({ file: file.name, reason: photo });
      else await send(file, photo);
    });

  return (
    <div className="flex flex-col items-center gap-3">
      <Avatar username={profile.username} link={profile.avatar} className="size-24" />
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // otherwise the same file cannot be chosen again
          event.target.value = '';
          if (file) void choose(file);
        }}
      />
      <div className="flex items-center gap-2">
        <Button variant="ghost" className="bg-muted" disabled={disabled || busy} onClick={() => input.current?.click()}>
          {t('profile.changePhoto')}
        </Button>
        {busy && (
          <span role="status" aria-label={t('loading')} className="size-5 animate-spin rounded-full border-2 border-muted border-t-primary" />
        )}
      </div>
      {waking && <WakingMessage className="text-sm" />}
      {refused && (
        <p role="alert" className="text-center text-sm wrap-anywhere text-danger">
          {t(`create.${refused.reason}`, { file: refused.file })}
        </p>
      )}
      {unsent && (
        <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm text-danger">
          <p>{t(texts[errorData(unsent.error).code ?? ''] ?? 'error.save')}</p>
          <Button onClick={() => void start(() => send(unsent.file, unsent.photo))}>{t('action.retry')}</Button>
        </div>
      )}
    </div>
  );
}

// The middle square of a photo as a small file (ADR-0012), or why the file does not suit.
async function cutMiddle(file: File): Promise<Blob | PhotoProblem> {
  const photo = await openPhoto(file);
  if (typeof photo === 'string') return photo;
  URL.revokeObjectURL(photo.preview);
  return cutPhoto({ ...photo, file, crop: centred }, 'square').catch(() => 'broken' as const);
}
