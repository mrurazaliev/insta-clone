'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ProfileTabs, type ProfileTab } from '@/features/reposts/components/profile-tabs';
import { RepostGrid } from '@/features/reposts/components/repost-grid';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, buttonVariants } from '@/shared/ui/button';
import type { Profile } from '../api';
import { FollowButton } from './follow-button';
import { PostGrid } from './post-grid';
import { ProfileForm } from './profile-form';
import { ProfileHeader } from './profile-header';

export function ProfileView({ profile, tab }: { profile: Profile; tab: ProfileTab }) {
  const t = useT();
  const [editing, setEditing] = useState(false);

  if (editing) return <ProfileForm profile={profile} onClose={() => setEditing(false)} />;

  return (
    <div className="mx-auto max-w-4xl">
      <ProfileHeader profile={profile}>
        {profile.mine ? (
          <>
            {/* in Russian this name takes two lines on a narrow phone */}
            <Button variant="ghost" className="h-auto min-h-9 self-stretch bg-muted py-1" onClick={() => setEditing(true)}>
              {t('profile.edit')}
            </Button>
            <Link href={`/${profile.username}/close-friends`} className={buttonVariants({ variant: 'ghost', className: 'h-auto min-h-9 self-stretch bg-muted py-1' })}>
              {t('instant.close')}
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
      <ProfileTabs username={profile.username} open={tab} />
      {tab === 'reposts' ? <RepostGrid username={profile.username} /> : <PostGrid profile={profile} />}
    </div>
  );
}