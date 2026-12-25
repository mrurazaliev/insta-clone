'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useOnline } from '@/shared/lib/use-online';
import { useWaking } from '@/shared/lib/use-waking';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { Skeleton } from '@/shared/ui/skeleton';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetMyProfileQuery } from '../api';
import { ProfileForm } from './profile-form';
import { ProfileHeader } from './profile-header';

// The states are the same as in section-screen.tsx.
export function MyProfile() {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const { data, error, isError, isFetching, refetch } = useGetMyProfileQuery();
  const online = useOnline();
  const waking = useWaking(isFetching && !data);

  // first, so that a failed check does not close the form with its text
  if (data && editing) return <ProfileForm profile={data} onClose={() => setEditing(false)} />;

  if (isError && !isFetching && (online || !data)) return <LoadError error={error} onRetry={refetch} />;

  if (waking) return <WakingMessage className="mx-auto flex min-h-[60dvh] max-w-sm items-center px-4" />;

  if (!data) {
    return (
      <div role="status" aria-label={t('loading')} className="mx-auto flex max-w-4xl gap-4 px-4 py-6 md:gap-10">
        <Skeleton className="size-20 shrink-0 rounded-full md:size-36" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <ProfileHeader profile={data}>
        <Button variant="ghost" className="bg-muted" onClick={() => setEditing(true)}>
          {t('profile.edit')}
        </Button>
      </ProfileHeader>
      <EmptyState text={t('empty.profile.text')} action={t('empty.profile.action')} href="/search" />
    </div>
  );
}