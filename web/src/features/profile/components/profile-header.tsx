'use client';

import Link from 'next/link';
import { ProfileNote } from '@/features/notes/components/profile-note';
import { pluralOf, type TextKey } from '@/shared/lib/i18n';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { isClosed, type Profile, type Side } from '../api';
import { shortAddress } from '../website';
import { ProfileOptions } from './profile-options';
import { ProfilePhoto } from './profile-photo';

// `children` are the buttons of the profile: they share the whole width.
export function ProfileHeader({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const { username, name, bio, website, mine } = profile;

  return (
    <header className="mx-auto flex max-w-[686px] flex-col gap-6 px-4 py-6 md:py-8">
      <div className="flex items-start gap-4 md:gap-10">
        <div className="relative shrink-0">
          <ProfilePhoto profile={profile} />
          <ProfileNote username={username} mine={mine} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="min-w-0 text-xl font-semibold wrap-anywhere md:text-2xl">{username}</h1>
              {mine && <ProfileOptions />}
            </div>
            {name && <p className="text-sm font-semibold wrap-anywhere">{name}</p>}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 md:gap-x-6">
            <p>
              <NumberWithWord n={profile.posts} forms="profile.postsOf" />
            </p>
            <PeopleNumber profile={profile} side="followers" />
            <PeopleNumber profile={profile} side="following" />
          </div>
          {bio && <p className="wrap-anywhere whitespace-pre-line">{bio}</p>}
          {website && (
            <a href={website} target="_blank" rel="noopener noreferrer nofollow" className="-my-3 self-start py-3 text-sm font-semibold wrap-anywhere text-link hover:underline">
              {shortAddress(website)}
            </a>
          )}
        </div>
      </div>
      <div className="grid auto-cols-fr grid-flow-col items-start gap-2 [&_a]:h-11 [&_button]:h-11">{children}</div>
    </header>
  );
}

// It opens the list, unless the list is closed to me.
function PeopleNumber({ profile, side }: { profile: Profile; side: Side }) {
  const number = <NumberWithWord n={profile[side]} forms={`profile.${side}Of`} />;

  if (isClosed(profile)) return <p>{number}</p>;
  return (
    <Link href={`/${profile.username}/${side}`} className="-my-2.5 py-2.5 hover:underline">
      {number}
    </Link>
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
