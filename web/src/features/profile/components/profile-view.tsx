'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button, buttonVariants } from '@/shared/ui/button';
import { isClosed, type Profile } from '../api';
import { FollowButton } from './follow-button';
import { PostGrid } from './post-grid';
import { ProfileForm } from './profile-form';
import { ProfileHeader } from './profile-header';

export function ProfileView({ profile }: { profile: Profile }) {
  const t = useT();
  const [editing, setEditing] = useState(false);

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
      {isClosed(profile) ? <ClosedProfile /> : <PostGrid profile={profile} />}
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
