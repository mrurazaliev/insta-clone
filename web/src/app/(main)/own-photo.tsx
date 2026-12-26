'use client';

import { useGetProfileQuery } from '@/features/profile/api';
import { Avatar } from '@/shared/ui/avatar';

// My photo for the menu. The page of the profile reads the same answer, so a new photo is here at once.
export function OwnPhoto() {
  const { data } = useGetProfileQuery(undefined);
  return <Avatar username={data?.username ?? ''} link={data?.avatar} className="size-6" />;
}
