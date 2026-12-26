'use client';

import { useState } from 'react';
import { useChosenPhoto } from '@/features/chats/chat/use-chosen-photo';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { photoTypes } from '@/shared/lib/photo-file';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { FilesButton } from '@/shared/ui/files-button';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { WindowFooter } from '@/shared/ui/window-footer';
import { useSendInstantMutation, useSendInstantPhotoMutation, type Group } from '../api';

const groups = [
  { group: 'close', label: 'instant.close' },
  { group: 'mutual', label: 'instant.mutual' },
] as const;

type Props = { onBusy: (busy: boolean) => void; onClose: () => void; onSent: () => void };

// Chooses or takes a photo, asks who gets it and sends it.
export function SendInstant({ onBusy, onClose, onSent }: Props) {
  const t = useT();
  const [sendPhoto] = useSendInstantPhotoMutation();
  const [sendInstant] = useSendInstantMutation();
  const { run, state, waking } = useChange();
  const { photo, setPhoto, refused, refuse, reading, choose } = useChosenPhoto();
  const [to, setTo] = useState<Group>('close');
  const [error, setError] = useState<unknown>();
  const isIdle = state === 'idle';

  const choosePhoto = ([file]: File[]) => {
    if (!file) return;
    setError(undefined);
    void choose(file);
  };

  const send = async () => {
    if (!photo) return;
    setError(undefined);
    onBusy(true);
    // the file goes first; one the server already has is not sent again
    const result = await run(async () => {
      const file = photo.id ? { data: { id: photo.id } } : await sendPhoto(photo.file);
      if (!file.data) return { error: file.error };
      setPhoto({ ...photo, id: file.data.id });
      return sendInstant({ requestId: photo.requestId, photo: file.data.id, to });
    });
    onBusy(false);
    if (!result) return;
    if (!result.error) return onSent();

    const { code, reason } = errorData(result.error);
    if (code === 'photo_rejected' && reason) return refuse(photo, reason);
    // it waited too long and is deleted: the next try sends the file anew
    if (code === 'photos_missing') setPhoto({ ...photo, id: undefined });
    setError(result.error);
  };

  // the same sending is for the same group: after a lost answer another group is another Instant
  const chooseGroup = (group: Group) => {
    setTo(group);
    setError(undefined);
    if (photo) setPhoto({ ...photo, requestId: crypto.randomUUID() });
  };

  return (
    <Dialog title={t('instant.new')} onClose={onClose} locked={!isIdle}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="flex flex-wrap items-center gap-2">
          <FilesButton accept={photoTypes} onFiles={choosePhoto} reading={reading} disabled={!isIdle} variant="ghost" className="bg-muted">
            {t('chat.choosePhoto')}
          </FilesButton>
          <CameraButton onFiles={choosePhoto} disabled={!isIdle} />
        </div>
        {refused && (
          <p role="alert" className="text-sm wrap-anywhere text-danger">
            {t(`create.${refused.reason}`, { file: refused.file })}
          </p>
        )}
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- a file of the device
          <img src={photo.preview} alt={t('chat.photo')} className="mx-auto max-h-[45dvh] min-h-0 rounded-lg object-contain" />
        )}
        <fieldset disabled={!isIdle} className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">{t('instant.to')}</legend>
          {groups.map(({ group, label }) => (
            <label key={group} className="flex items-center gap-2">
              <input type="radio" name="group" checked={to === group} onChange={() => chooseGroup(group)} className="size-4 accent-primary" />
              {t(label)}
            </label>
          ))}
        </fieldset>
        <p className="text-sm text-muted-foreground">{t('instant.hint')}</p>
        {waking && <WakingMessage className="text-sm" />}
        <ChangeError error={error} failed={errorData(error).code === 'no_recipients' ? 'instant.nobody' : 'error.send'} />
      </div>
      <WindowFooter>
        <span className="flex size-5 items-center">{!isIdle && !waking && <Spinner className="size-5" />}</span>
        <Button disabled={!photo || !isIdle || reading} onClick={send}>
          {t('chat.send')}
        </Button>
      </WindowFooter>
    </Dialog>
  );
}

// The browser of a phone opens its camera for such a field; on a computer it would only be the same choice of files.
function CameraButton({ onFiles, disabled }: { onFiles: (files: File[]) => void; disabled: boolean }) {
  const t = useT();

  return (
    <div className="hidden pointer-coarse:block">
      <FilesButton accept="image/*" capture onFiles={onFiles} reading={false} disabled={disabled} variant="ghost" className="bg-muted">
        {t('instant.take')}
      </FilesButton>
    </div>
  );
}
