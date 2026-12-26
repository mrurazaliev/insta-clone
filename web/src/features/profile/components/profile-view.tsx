'use client';

import { CircleStar } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ProfileTabs, type ProfileTab } from '@/features/reposts/components/profile-tabs';
import { RepostGrid } from '@/features/reposts/components/repost-grid';
import { SavedGrid } from '@/features/saved/components/saved-grid';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, buttonVariants } from '@/shared/ui/button';
import { isClosed, type Profile } from '../api';
import { FollowButton } from './follow-button';
import { PostGrid } from './post-grid';
import { ProfileForm } from './profile-form';
import { ProfileHeader } from './profile-header';

export function ProfileView({ profile, tab }: { profile: Profile; tab: ProfileTab }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  // nobody sees what another person has saved
  const shown = tab === 'saved' && !profile.mine ? 'posts' : tab;

  if (editing) return <ProfileForm profile={profile} onClose={() => setEditing(false)} />;

  return (
    <div className="mx-auto max-w-4xl">
      <ProfileHeader profile={profile}>
        {profile.mine ? (
          <Button variant="ghost" className="bg-muted" onClick={() => setEditing(true)}>
            {t('profile.edit')}
          </Button>
        ) : (
          <>
            <FollowButton profile={profile} className="items-stretch" />
            <Link href={`/messages/${profile.username}`} className={buttonVariants({ variant: 'ghost', className: 'bg-muted' })}>
              {t('chat.message')}
            </Link>
          </>
        )}
      </ProfileHeader>
      {profile.mine && (
        <Link
          href={`/${profile.username}/close-friends`}
          className="mx-4 mb-4 inline-flex h-9 items-center gap-2 text-sm font-semibold hover:underline"
        >
          <CircleStar aria-hidden className="size-5" />
          {t('instant.close')}
        </Link>
      )}
      {isClosed(profile) ? (
        <ClosedProfile />
      ) : (
        <>
          <ProfileTabs username={profile.username} mine={profile.mine} open={shown} />
          {shown === 'posts' && <PostGrid profile={profile} onEdit={() => setEditing(true)} />}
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
