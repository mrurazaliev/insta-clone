'use client';

import { UserRound } from 'lucide-react';
import { useState } from 'react';
import { avatarApi } from '@/shared/api/avatar-api';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';

type Props = { username: string; link?: string | null; letter?: boolean; className?: string };

// The photo of a person, or the placeholder: a figure, or the first letter of the name. The name always stands next to it, so it has no text of its own.
export function Avatar({ username, link, letter = false, className }: Props) {
  return (
    <span
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground',
        className,
      )}
    >
      {letter ? <span aria-hidden>{username.charAt(0).toUpperCase()}</span> : <UserRound aria-hidden className="size-1/2" />}
      {/* every answer has a new link to the same file: only another file is another photo */}
      {link && <AvatarPhoto key={link.split('?')[0]} username={username} link={link} />}
    </span>
  );
}

// It keeps its link until the link fails: a new one would download the same photo again (plan 005, D9).
function AvatarPhoto({ username, link }: { username: string; link: string }) {
  const dispatch = useAppDispatch();
  const [photo, setPhoto] = useState<{ link: string | null; isNew: boolean }>({ link, isNew: false });

  // a link works for 15 minutes; a new one is asked for only once
  const renew = async () => {
    setPhoto({ link: null, isNew: true });
    if (photo.isNew) return;
    const { data } = await dispatch(avatarApi.endpoints.getNewAvatar.initiate(username, { forceRefetch: true, subscribe: false }));
    setPhoto({ link: data ?? null, isNew: true });
  };

  if (!photo.link) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it
    <img loading="lazy" src={photo.link} alt="" draggable={false} onError={() => void renew()} className="absolute inset-0 size-full object-cover" />
  );
}
