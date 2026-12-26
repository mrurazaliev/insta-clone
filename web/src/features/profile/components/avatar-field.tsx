'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { FilesButton } from '@/shared/ui/files-button';
import type { Profile } from '../api';
import { avatarTypes, type AvatarChange } from '../use-avatar';
import { AvatarProblem } from './avatar-problem';

type Props = { profile: Profile; avatar: AvatarChange; disabled: boolean };

// The card with the avatar in the form of the profile.
export function AvatarField({ profile: { username, avatar: link }, avatar, disabled }: Props) {
  const t = useT();

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-muted p-4">
      <div className="flex items-center gap-4">
        <Avatar username={username} link={link} className="size-14 bg-background" />
        <p className="min-w-0 flex-1 truncate font-semibold">{username}</p>
        <FilesButton
          className="h-11 md:h-9"
          accept={avatarTypes}
          disabled={disabled || avatar.busy}
          reading={avatar.busy}
          onFiles={([file]) => file && void avatar.choose(file)}
        >
          {t('profile.changePhoto')}
        </FilesButton>
      </div>
      <AvatarProblem avatar={avatar} />
    </div>
  );
}
