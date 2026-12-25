'use client';

import Link from 'next/link';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import type { Profile } from '../api';

// `children` is the button of the profile: «Edit profile» or «Follow».
export function ProfileHeader({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const t = useT();
  const { username } = profile;

  return (
    <header className="flex items-start gap-4 px-4 py-6 md:gap-10">
      <Avatar username={username} link={profile.avatar} className="size-20 md:size-36" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h1 className="text-xl break-words">{username}</h1>
        <div>{children}</div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 md:gap-x-6">
          <p className="flex flex-col">
            <NumberWithLabel value={profile.posts} label={t('profile.posts')} />
          </p>
          <Link href={`/${username}/followers`} className="flex flex-col hover:underline">
            <NumberWithLabel value={profile.followers} label={t('profile.followers')} />
          </Link>
          <Link href={`/${username}/following`} className="flex flex-col hover:underline">
            <NumberWithLabel value={profile.following} label={t('profile.following')} />
          </Link>
        </div>
        {profile.name && <p className="font-semibold break-words">{profile.name}</p>}
        {profile.bio && <p className="break-words whitespace-pre-line">{profile.bio}</p>}
      </div>
    </header>
  );
}

function NumberWithLabel({ value, label }: { value: number; label: string }) {
  return (
    <>
      <span className="font-semibold">{value}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </>
  );
}