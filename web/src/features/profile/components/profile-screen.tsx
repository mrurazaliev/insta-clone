'use client';

import { errorData } from '@/shared/api/api-error';
import type { ProfileTab } from '@/features/reposts/components/profile-tabs';
import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadState } from '@/shared/ui/load-state';
import { useGetProfileQuery } from '../api';
import { ProfileView } from './profile-view';

// Without a username it is my own profile.
export function ProfileScreen({ username, tab = 'posts' }: { username?: string; tab?: ProfileTab }) {
  const t = useT();
  const profile = useGetProfileQuery(username);
  const { data, error, isError, isFetching } = profile;

  if (!data && !isFetching && errorData(error).code === 'not_found') {
    return <EmptyState text={t('error.notFound')} action={t('action.home')} href="/" />;
  }

  // a failed check does not take away the profile, nor the form with its text
  return <LoadState request={{ ...profile, isError: isError && !data }}>{(shown) => <ProfileView profile={shown} tab={tab} />}</LoadState>;
}