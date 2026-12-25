'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { useOnline } from '@/shared/lib/use-online';
import { useWaking } from '@/shared/lib/use-waking';
import { LoadError } from './load-error';
import { Skeleton } from './skeleton';
import { WakingMessage } from './waking-message';

type Request<T> = { data?: T; error?: unknown; isError: boolean; isFetching: boolean; refetch: () => unknown };
type Props<T> = { request: Request<T>; children: (data: T) => React.ReactNode };

// A placeholder, the message about a waking server or an error, until there is something to show.
export function LoadState<T>({ request, children }: Props<T>) {
  const t = useT();
  const { data, error, isError, isFetching, refetch } = request;
  const online = useOnline();
  const waking = useWaking(isFetching && !data);

  // without internet what is already shown stays; otherwise a failed check is said (002-AC33)
  if (isError && !isFetching && (online || !data)) return <LoadError error={error} onRetry={refetch} />;

  if (waking) return <WakingMessage className="mx-auto flex min-h-[60dvh] max-w-sm items-center px-4" />;

  if (!data) {
    return (
      <div role="status" aria-label={t('loading')} className="mx-auto flex max-w-sm flex-col gap-4 p-4">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }

  return children(data);
}
