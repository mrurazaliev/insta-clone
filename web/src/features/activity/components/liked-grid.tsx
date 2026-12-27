'use client';

import { PhotoGrid } from '@/features/profile/components/photo-grid';
import { useT } from '@/shared/lib/i18n/use-t';
import { useGetLikedInfiniteQuery } from '../api';

// What I have liked, the last liked first. Only what is still open to me.
export function LikedGrid() {
  const t = useT();
  const liked = useGetLikedInfiniteQuery();

  return <PhotoGrid grid={liked} empty={<p className="px-4 py-16 text-center text-muted-foreground">{t('activity.noLikes')}</p>} />;
}
