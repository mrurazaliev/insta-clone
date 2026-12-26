'use client';

import { PhotoGrid } from '@/features/profile/components/photo-grid';
import { useT } from '@/shared/lib/i18n/use-t';
import { useGetRepostsInfiniteQuery } from '../api';

// What a person has reposted, the newest repost first.
export function RepostGrid({ username }: { username: string }) {
  const t = useT();
  const reposts = useGetRepostsInfiniteQuery(username);

  return <PhotoGrid grid={reposts} empty={<p className="px-4 py-16 text-center text-muted-foreground">{t('repost.none')}</p>} />;
}
