'use client';

import { LoadState } from '@/shared/ui/load-state';
import { useGetProfileQuery, type Profile } from '../api';

// What needs my own profile. A failed check does not take away the form with its text.
export function MyProfile({ children }: { children: (profile: Profile) => React.ReactNode }) {
  const profile = useGetProfileQuery(undefined);

  return <LoadState request={{ ...profile, isError: profile.isError && !profile.data }}>{children}</LoadState>;
}
