'use client';

import { Camera } from 'lucide-react';
import { useRef } from 'react';
import { ProfileNote } from '@/features/notes/components/profile-note';
import { Ring } from '@/features/stories/ring';
import { useOpenStories } from '@/features/stories/viewer/viewer-provider';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { Spinner } from '@/shared/ui/spinner';
import type { Profile } from '../api';
import { avatarTypes, useAvatar } from '../use-avatar';
import { AvatarProblem } from './avatar-problem';

const size = 'size-20 border-2 border-background md:size-[150px]';
const round = 'shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

// The big photo of a profile, with the note above it (037).
export function ProfilePhoto({ profile }: { profile: Profile }) {
  return (
    <div className="relative shrink-0">
      <Photo profile={profile} />
      <ProfileNote username={profile.username} mine={profile.mine} />
    </div>
  );
}

// With a ring it opens the Stories; my own without Stories is changed by a press.
function Photo({ profile }: { profile: Profile }) {
  const { username, avatar, hasStories, mine } = profile;
  const t = useT();
  const openStories = useOpenStories(username);

  if (mine && !hasStories) return <MyPhoto profile={profile} />;

  const photo = (
    <Ring shown={hasStories}>
      <Avatar username={username} link={avatar} className={size} />
    </Ring>
  );
  if (!hasStories) return photo;
  return (
    <button type="button" aria-label={t('tray.author', { username })} onClick={openStories} className={round}>
      {photo}
    </button>
  );
}

function MyPhoto({ profile: { username, avatar: link } }: { profile: Profile }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const avatar = useAvatar();

  return (
    <div className="flex max-w-40 shrink-0 flex-col items-center gap-2">
      <input
        ref={input}
        type="file"
        hidden
        accept={avatarTypes}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // otherwise the same file cannot be chosen again
          event.target.value = '';
          if (file) void avatar.choose(file);
        }}
      />
      <button
        type="button"
        aria-label={t('profile.changePhoto')}
        aria-busy={avatar.busy}
        onClick={() => !avatar.busy && input.current?.click()}
        className={`group relative ${round}`}
      >
        <Ring shown={false}>
          <Avatar username={username} link={link} className={size} />
        </Ring>
        <span
          data-camera
          className="absolute inset-[5px] flex items-center justify-center rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-aria-busy:opacity-100"
        >
          {avatar.busy ? <Spinner /> : <Camera aria-hidden className="size-1/3" />}
        </span>
      </button>
      <AvatarProblem avatar={avatar} />
    </div>
  );
}
