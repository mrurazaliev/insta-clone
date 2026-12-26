'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { useGetGridInfiniteQuery, type Profile } from '../api';
import { PhotoGrid } from './photo-grid';

export function PostGrid({ profile: { username, mine } }: { profile: Profile }) {
  const t = useT();
  const grid = useGetGridInfiniteQuery(username);

  return (
    <PhotoGrid
      grid={grid}
      username={username}
      empty={
        mine ? (
          <EmptyState text={t('empty.profile.text')} action={t('empty.profile.action')} href="/search" />
        ) : (
          <p className="px-4 py-16 text-center text-muted-foreground">{t('profile.empty')}</p>
        )
      }
    />
  );
}
