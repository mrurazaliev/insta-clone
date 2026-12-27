'use client';

import Link from 'next/link';
import { HighlightsRow } from '@/features/highlights/components/highlights-row';
import { ProfileTabs, type ProfileTab } from '@/features/reposts/components/profile-tabs';
import { RepostGrid } from '@/features/reposts/components/repost-grid';
import { SavedGrid } from '@/features/saved/components/saved-grid';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { isClosed, type Profile } from '../api';
import { FollowButton } from './follow-button';
import { PostGrid } from './post-grid';
import { ProfileHeader } from './profile-header';

export function ProfileView({ profile, tab }: { profile: Profile; tab: ProfileTab }) {
  const t = useT();
  // nobody sees what another person has saved
  const shown = tab === 'saved' && !profile.mine ? 'posts' : tab;

  return (
    <div className="mx-auto max-w-[935px]">
      <ProfileHeader profile={profile}>
        {profile.mine ? (
          <>
            <Link href="/settings/profile" className={buttonVariants({ variant: 'ghost', className: 'bg-muted' })}>
              {t('profile.edit')}
            </Link>
            <Link href="/archive" className={buttonVariants({ variant: 'ghost', className: 'bg-muted' })}>
              {t('profile.archive')}
            </Link>
          </>
        ) : (
          <>
            <FollowButton profile={profile} className="items-stretch" />
            <Link href={`/messages/${profile.username}`} className={buttonVariants({ variant: 'ghost', className: 'bg-muted' })}>
              {t('chat.message')}
            </Link>
          </>
        )}
      </ProfileHeader>
      {isClosed(profile) ? (
        <ClosedProfile />
      ) : (
        <>
          <HighlightsRow author={profile.username} />
          <ProfileTabs username={profile.username} mine={profile.mine} open={shown} />
          {shown === 'posts' && <PostGrid profile={profile} />}
          {shown === 'reposts' && <RepostGrid username={profile.username} />}
          {shown === 'saved' && <SavedGrid />}
        </>
      )}
    </div>
  );
}

function ClosedProfile() {
  const t = useT();

  return (
    <div className="flex flex-col items-center gap-1 border-t px-4 py-16 text-center">
      <h2 className="font-semibold">{t('profile.private')}</h2>
      <p className="text-muted-foreground">{t('profile.privateHint')}</p>
    </div>
  );
}
