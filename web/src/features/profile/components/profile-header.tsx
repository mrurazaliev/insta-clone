'use client';

import { UserRound } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import type { Profile } from '../api';

// the button of the profile: «Edit profile» or, later, «Follow»
export function ProfileHeader({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const t = useT();

  return (
    <header className="flex items-start gap-4 px-4 py-6 md:gap-10">
      {/* a placeholder until avatars can be uploaded */}
      <div className="flex size-20 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground md:size-36">
        <UserRound aria-hidden className="size-1/2" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h1 className="text-xl break-words">{profile.username}</h1>
        <div>{children}</div>
        {/* posts come with feature 005 */}
        <p className="flex flex-col">
          <span className="font-semibold">{0}</span>
          <span className="text-sm text-muted-foreground">{t('profile.posts')}</span>
        </p>
        {profile.name && <p className="font-semibold break-words">{profile.name}</p>}
        {profile.bio && <p className="break-words whitespace-pre-line">{profile.bio}</p>}
      </div>
    </header>
  );
}