'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import type { Profile } from '../api';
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
          <FollowButton profile={profile} />
        )}
      </ProfileHeader>
      <PostGrid profile={profile} />
    </div>
  );
}