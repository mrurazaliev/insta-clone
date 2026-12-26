'use client';

import Link from 'next/link';
import { Ring } from '@/features/stories/ring';
import { useOpenStories } from '@/features/stories/viewer/viewer-provider';
import { pluralOf, type TextKey } from '@/shared/lib/i18n';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import type { Profile } from '../api';

// `children` are the buttons of the profile: they share the whole width.
export function ProfileHeader({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const { username, name, bio } = profile;

  return (
    <header className="flex flex-col gap-6 px-4 py-6">
      <div className="flex items-start gap-4 md:gap-10">
        <ProfileAvatar profile={profile} />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <h1 className="text-xl font-semibold wrap-anywhere">{username}</h1>
            {name && <p className="text-sm font-semibold wrap-anywhere">{name}</p>}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 md:gap-x-6">
            <p>
              <NumberWithWord n={profile.posts} forms="profile.postsOf" />
            </p>
            <Link href={`/${username}/followers`} className="hover:underline">
              <NumberWithWord n={profile.followers} forms="profile.followersOf" />
            </Link>
            <Link href={`/${username}/following`} className="hover:underline">
              <NumberWithWord n={profile.following} forms="profile.followingOf" />
            </Link>
          </div>
          {bio && <p className="wrap-anywhere whitespace-pre-line">{bio}</p>}
        </div>
      </div>
      <div className="grid auto-cols-fr grid-flow-col items-start gap-2">{children}</div>
    </header>
  );
}

// With a ring it opens the Stories of this person.
function ProfileAvatar({ profile: { username, avatar, hasStories } }: { profile: Profile }) {
  const t = useT();
  const openStories = useOpenStories(username);
  const photo = (
    <Ring shown={hasStories}>
      <Avatar username={username} link={avatar} className="size-20 border-2 border-background md:size-36" />
    </Ring>
  );

  if (!hasStories) return photo;
  return (
    <button
      type="button"
      aria-label={t('tray.author', { username })}
      onClick={openStories}
      className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {photo}
    </button>
  );
}

function NumberWithWord({ n, forms }: { n: number; forms: TextKey }) {
  const t = useT();
  const [locale] = useLocale();

  return (
    <>
      <span className="font-semibold">{n}</span> <span className="text-muted-foreground">{pluralOf(locale, t(forms), n)}</span>
    </>
  );
}
