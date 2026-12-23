'use client';

import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { sections, type SectionId } from '@/shared/layout/sections';
import { useOnline } from '@/shared/lib/use-online';
import { EmptyState } from './empty-state';
import { LoadError } from './load-error';
import { Skeleton } from './skeleton';

// Loading, error and empty state of one section. A feature replaces it on its own page.
export function SectionScreen({ section }: { section: SectionId }) {
  const t = useT();
  const { data, error, isError, isFetching, refetch } = useGetAccountQuery();
  const online = useOnline();

  // without internet what is already shown stays; otherwise a failed check is said (002-AC33)
  if (isError && !isFetching && (online || !data)) return <LoadError error={error} onRetry={refetch} />;

  if (!data) {
    return (
      <div role="status" aria-label={t('loading')} className="mx-auto flex max-w-sm flex-col gap-4 p-4">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }

  const { emptyHref } = sections.find((item) => item.id === section)!;

  return <EmptyState text={t(`empty.${section}.text`)} action={t(`empty.${section}.action`)} href={emptyHref} />;
}
