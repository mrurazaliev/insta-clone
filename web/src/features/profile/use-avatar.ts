import { useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { centred } from '@/shared/lib/crop';
import { cutPhoto } from '@/shared/lib/cut-photo';
import { openPhoto, type PhotoProblem } from '@/shared/lib/photo-file';
import { useChangeAvatarMutation } from './api';

export const avatarTypes = 'image/jpeg,image/png,image/webp';

// A new avatar: a chosen photo is saved at once, its middle square stays.
export function useAvatar() {
  const [changeAvatar] = useChangeAvatarMutation();
  const { run, waking } = useChange();
  const [busy, setBusy] = useState(false);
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
    setBusy(true);
    await work();
    setBusy(false);
  };

  const choose = (file: File) =>
    start(async () => {
      const photo = await cutMiddle(file);
      if (typeof photo === 'string') setRefused({ file: file.name, reason: photo });
      else await send(file, photo);
    });

  const retry = () => unsent && start(() => send(unsent.file, unsent.photo));

  return { choose, retry, busy, waking, refused, unsent };
}

export type AvatarChange = ReturnType<typeof useAvatar>;

// The middle square of a photo as a small file (ADR-0012), or why the file does not suit.
async function cutMiddle(file: File): Promise<Blob | PhotoProblem> {
  const photo = await openPhoto(file);
  if (typeof photo === 'string') return photo;
  URL.revokeObjectURL(photo.preview);
  return cutPhoto({ ...photo, file, crop: centred }, 'square').catch(() => 'broken' as const);
}
