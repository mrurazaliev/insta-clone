'use client';

import { PhotoGrid } from '@/features/profile/components/photo-grid';
import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { useGetExploreInfiniteQuery } from '../api';

// New posts of people whom the viewer does not follow.
export function ExploreGrid() {
  const t = useT();
  const explore = useGetExploreInfiniteQuery();

  return <PhotoGrid tall grid={explore} empty={<EmptyState text={t('empty.explore.text')} action={t('empty.explore.action')} href="/reels" />} />;
}
