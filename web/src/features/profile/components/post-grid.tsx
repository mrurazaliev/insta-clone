'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { useGetGridInfiniteQuery, type Profile } from '../api';
import { FirstSteps } from './first-steps';
import { PhotoGrid } from './photo-grid';

export function PostGrid({ profile, onEdit }: { profile: Profile; onEdit: () => void }) {
  const t = useT();
  const { username, mine } = profile;
  const grid = useGetGridInfiniteQuery(username);

  return (
    <PhotoGrid
      grid={grid}
      username={username}
      empty={
        mine ? (
          <>
            <FirstSteps profile={profile} onEdit={onEdit} />
            <EmptyState text={t('empty.profile.text')} action={t('empty.profile.action')} href="/search" className="min-h-0 py-12" />
          </>
        ) : (
          <p className="px-4 py-16 text-center text-muted-foreground">{t('profile.empty')}</p>
        )
      }
    />
  );
}
