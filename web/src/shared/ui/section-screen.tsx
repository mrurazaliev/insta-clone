'use client';

import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { sections, type SectionId } from '@/shared/layout/sections';
import { EmptyState } from './empty-state';
import { LoadState } from './load-state';

// Loading, error and empty state of one section. A feature replaces it on its own page.
export function SectionScreen({ section }: { section: Exclude<SectionId, 'home' | 'search'> }) {
  const t = useT();
  const account = useGetAccountQuery();
  const { emptyHref = '/' } = sections.find((item) => item.id === section)!;

  return (
    <LoadState request={account}>
      {() => <EmptyState text={t(`empty.${section}.text`)} action={t(`empty.${section}.action`)} href={emptyHref} />}
    </LoadState>
  );
}
