'use client';

import { PhotoGrid } from '@/features/profile/components/photo-grid';
import { useT } from '@/shared/lib/i18n/use-t';
import { useGetSavedInfiniteQuery } from '../api';

// What I have saved, the last saved first. Nobody else sees it.
export function SavedGrid() {
  const t = useT();
  const saved = useGetSavedInfiniteQuery();

  return <PhotoGrid grid={saved} empty={<p className="px-4 py-16 text-center text-muted-foreground">{t('saved.none')}</p>} />;
}
