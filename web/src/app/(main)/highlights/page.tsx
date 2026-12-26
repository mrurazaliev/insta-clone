'use client';

import { HighlightsRow } from '@/features/highlights/components/highlights-row';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { LoadState } from '@/shared/ui/load-state';

// The ready row lives here until the lead places it in the profile.
export default function HighlightsPage() {
  const t = useT();
  const account = useGetAccountQuery();

  return (
    <LoadState request={account}>
      {({ username }) => (
        <div className="mx-auto max-w-4xl">
          <h1 className="px-4 py-4 text-xl font-semibold">{t('highlights.title')}</h1>
          <HighlightsRow author={username} />
        </div>
      )}
    </LoadState>
  );
}
