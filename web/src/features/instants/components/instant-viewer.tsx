'use client';

import { ChevronRight, X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import { useEffect, useEffectEvent, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { useAppDispatch } from '@/shared/store/hooks';
import { Avatar } from '@/shared/ui/avatar';
import { buttonVariants } from '@/shared/ui/button';
import { LoadState } from '@/shared/ui/load-state';
import { useReturnFocus } from '@/shared/ui/use-return-focus';
import { forgetInstant, useOpenInstantMutation, type Waiting } from '../api';

// The Instants on the whole screen, author after author, from the oldest. Showing one is what opens it.
export function InstantViewer({ authors, onClose }: { authors: Waiting[]; onClose: () => void }) {
  const t = useT();
  const [locale] = useLocale();
  const focus = useReturnFocus();
  const [index, setIndex] = useState(0);
  const [shownAt, setShownAt] = useState<{ createdAt: string; now: Date }>();
  const all = authors.flatMap(({ username, avatar, instants }) => instants.map((id) => ({ id, username, avatar })));
  const { id, username, avatar } = all[index]!;
  const isLast = index === all.length - 1;

  const next = () => {
    setShownAt(undefined);
    setIndex(index + 1);
  };

  return (
    <Primitive.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Primitive.Portal>
        <Primitive.Content
          aria-describedby={undefined}
          {...focus}
          className="on-video fixed inset-0 z-50 flex flex-col bg-black text-white outline-none"
        >
          <header className="flex h-14 shrink-0 items-center gap-2 px-3">
            <Avatar key={username} username={username} link={avatar} className="size-8" />
            <Primitive.Title aria-label={t('instant.photo', { username })} className="min-w-0 truncate text-sm font-semibold">
              {username}
            </Primitive.Title>
            {shownAt && (
              <time dateTime={shownAt.createdAt} className="shrink-0 text-sm text-muted-foreground">
                {timeAgo(new Date(shownAt.createdAt), shownAt.now, locale)}
              </time>
            )}
            <Primitive.Close
              aria-label={t('action.close')}
              title={t('action.close')}
              className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'ml-auto' })}
            >
              <X aria-hidden className="size-6" />
            </Primitive.Close>
          </header>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
            <OpenedInstant
              key={id}
              id={id}
              username={username}
              onShown={(createdAt) => setShownAt({ createdAt, now: new Date() })}
            />
          </div>
          <footer className="flex h-16 shrink-0 items-center justify-center">
            {!isLast && (
              <button type="button" onClick={next} className={buttonVariants({ variant: 'ghost', className: 'bg-muted' })}>
                {t('instant.next')}
                <ChevronRight aria-hidden className="size-5" />
              </button>
            )}
          </footer>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

type Props = { id: string; username: string; onShown: (createdAt: string) => void };

function OpenedInstant({ id, username, onShown }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  // the server gives the link again to the same request, when the answer or the photo was lost
  const [requestId] = useState(() => crypto.randomUUID());
  const [open, { data, error, isLoading, isUninitialized }] = useOpenInstantMutation();
  const [isBroken, setIsBroken] = useState(false);

  const show = async () => {
    const answer = await open({ id, requestId });
    if (answer.data) onShown(answer.data.createdAt);
    if (answer.data || errorData(answer.error).code === 'not_found') dispatch(forgetInstant(id));
  };
  const showAgain = () => {
    setIsBroken(false);
    void show();
  };
  const start = useEffectEvent(() => void show());
  useEffect(() => start(), []);

  if (errorData(error).code === 'not_found') return <p>{t('instant.gone')}</p>;
  return (
    <LoadState
      request={{ data, error, isError: isBroken || error !== undefined, isFetching: isUninitialized || isLoading, refetch: showAgain }}
    >
      {({ link }) => (
        // eslint-disable-next-line @next/next/no-img-element -- a private link that works once: Next.js cannot prepare it
        <img
          src={link}
          alt={t('instant.photo', { username })}
          onError={() => setIsBroken(true)}
          className="min-h-0 max-w-full flex-1 object-contain"
        />
      )}
    </LoadState>
  );
}
