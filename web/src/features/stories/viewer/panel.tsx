'use client';

import { X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import { useEffect } from 'react';
import { errorData } from '@/shared/api/api-error';
import { OfflineBanner } from '@/shared/layout/offline-banner';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useWaking } from '@/shared/lib/use-waking';
import { buttonVariants } from '@/shared/ui/button';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { Skeleton } from '@/shared/ui/skeleton';
import { useReturnFocus } from '@/shared/ui/use-return-focus';
import { WakingMessage } from '@/shared/ui/waking-message';

// `tryClose` says whether it may close now, and asks the person when something would be lost
export type PanelHandle = { tryClose: () => boolean };

type PanelProps = { title: string; onClose: () => void; children: React.ReactNode };

// A sheet that comes from below over the viewer, with something about the open Story.
export function Panel({ title, onClose, children }: PanelProps) {
  const t = useT();
  const focus = useReturnFocus();

  return (
    <Primitive.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Primitive.Content
          aria-describedby={undefined}
          {...focus}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[75dvh] max-w-[32rem] animate-in flex-col rounded-t-xl bg-popover text-popover-foreground outline-none slide-in-from-bottom motion-reduce:animate-none"
        >
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b pr-2 pl-4">
            <Primitive.Title className="truncate font-semibold">{title}</Primitive.Title>
            <Primitive.Close aria-label={t('action.close')} title={t('action.close')} className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
              <X aria-hidden className="size-5" />
            </Primitive.Close>
          </header>
          {children}
          {/* the one of the viewer is behind the panel */}
          <OfflineBanner />
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

// a list that comes in parts, as RTK Query gives it
type Request = {
  data?: unknown;
  error?: unknown;
  isError: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
};

type ListProps<T> = {
  request: Request;
  // of all parts; the same array until they change
  items: T[];
  // what to say when there is nobody and nothing
  empty: string;
  children: (item: T) => React.ReactNode;
};

const isGone = (error: unknown) => errorData(error).code === 'not_found';

// The list in a panel. The next part is asked for when its end is near.
export function PanelList<T>({ request, items, empty, children }: ListProps<T>) {
  const t = useT();
  const { data, error, isError, isFetching, hasNextPage, fetchNextPage } = request;
  const { list, furthest } = useFurthestSeen<HTMLUListElement>(items);

  const wantsMore = hasNextPage && furthest >= items.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // the Story has ended or was deleted: asking again would not help (010-AC64)
  if (!data && isGone(error)) return (
    <Message text={t('story.unavailable')} className="min-h-0 py-16">
      {null}
    </Message>
  );

  // an error does not take away what is already shown (010-AC63)
  return (
    <LoadState request={{ ...request, isError: isError && !data }}>
      {() => (
        <>
          {items.length === 0 && !hasNextPage && <p className="px-4 py-16 text-center">{empty}</p>}
          <ul ref={list}>{items.map(children)}</ul>
          <ListEnd request={request} />
        </>
      )}
    </LoadState>
  );
}

// What stands under the last item: the next part on its way, or its error.
function ListEnd({ request }: { request: Request }) {
  const t = useT();
  const { error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = request;
  const waking = useWaking(isFetchingNextPage);

  if (waking) return <WakingMessage className="px-4 py-6" />;

  if (isFetchingNextPage) {
    return (
      <div role="status" aria-label={t('loading')} className="p-4">
        <Skeleton className="h-4 w-1/3" />
      </div>
    );
  }

  if (!isError || isFetching) return null;
  if (isGone(error)) return <p className="px-4 py-6 text-center">{t('story.unavailable')}</p>;
  return <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-6" />;
}
