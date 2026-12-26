'use client';

import { useOnline } from '@/shared/lib/use-online';
import { useWaking } from '@/shared/lib/use-waking';
import { LoadError } from './load-error';
import { Spinner } from './spinner';
import { WakingMessage } from './waking-message';

type Request<T> = { data?: T; error?: unknown; isError: boolean; isFetching: boolean; refetch: () => unknown };
type Props<T> = { request: Request<T>; children: (data: T) => React.ReactNode };

// A spinner, the message about a waking server or an error, until there is something to show.
export function LoadState<T>({ request, children }: Props<T>) {
  const { data, error, isError, isFetching, refetch } = request;
  const online = useOnline();
  const waking = useWaking(isFetching && !data);

  // without internet what is already shown stays; otherwise a failed check is said (002-AC33)
  if (isError && !isFetching && (online || !data)) return <LoadError error={error} onRetry={refetch} />;

  if (waking) return <WakingMessage className="mx-auto flex min-h-[60dvh] max-w-sm items-center px-4" />;

  if (!data) {
    return (
      <div className="flex h-88 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return children(data);
}
