'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useGetProfileQuery } from '@/features/profile/api';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadState } from '@/shared/ui/load-state';

// The address the list had before the settings. For another name there is nothing to say (015-AC3).
export function CloseFriendsScreen({ username }: { username: string }) {
  const t = useT();
  const router = useRouter();
  const profile = useGetProfileQuery(username);
  const mine = profile.data?.mine;
  const nothing = <EmptyState text={t('error.notFound')} action={t('action.home')} href="/" />;

  useEffect(() => {
    if (mine) router.replace('/settings/close-friends');
  }, [mine, router]);

  if (!profile.data && !profile.isFetching && errorData(profile.error).code === 'not_found') return nothing;
  return <LoadState request={{ ...profile, isError: profile.isError && !profile.data }}>{() => !mine && nothing}</LoadState>;
}
