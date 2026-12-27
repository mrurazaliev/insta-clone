'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';
import type { Post } from '@/features/posts/api';
import { Comments } from '@/features/reactions/components/comments';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { useReturnFocus } from '@/shared/ui/use-return-focus';

// The comments of a Reel: a card beside the video from lg, a panel from below on a narrower screen.
export function ReelComments({ post, onClose }: { post: Post; onClose: () => void }) {
  const t = useT();
  const field = useRef<HTMLTextAreaElement>(null);
  const focus = useReturnFocus();
  // Beside the video the rest of the page works too. Decided once: Radix draws another component for each,
  // and with a change of the width the typed text would be lost.
  const [isBeside] = useState(() => window.matchMedia('(min-width: 64rem)').matches);

  return (
    <Dialog.Root open modal={!isBeside} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        {!isBeside && <Dialog.Overlay className="fixed inset-0 z-40 animate-in bg-black/60 fade-in motion-reduce:animate-none" />}
        <Dialog.Content
          aria-describedby={undefined}
          {...focus}
          onInteractOutside={(event) => isBeside && event.preventDefault()}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[75dvh] max-w-[32rem] animate-in flex-col rounded-t-3xl bg-popover text-popover-foreground outline-none duration-300 slide-in-from-bottom motion-reduce:animate-none lg:inset-x-auto lg:top-1/2 lg:right-4 lg:bottom-auto lg:h-[min(40rem,calc(100dvh-4rem))] lg:w-96 lg:-translate-y-1/2 lg:rounded-3xl lg:border lg:shadow-lg lg:fade-in lg:slide-in-from-right-8 lg:slide-in-from-bottom-0"
        >
          <header className="grid h-14 shrink-0 grid-cols-[2.75rem_1fr_2.75rem] items-center px-2">
            <Dialog.Close
              aria-label={t('action.close')}
              title={t('action.close')}
              className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'size-11' })}
            >
              <X aria-hidden className="size-6" />
            </Dialog.Close>
            <Dialog.Title className="text-center font-semibold">{t('reel.comments')}</Dialog.Title>
          </header>
          <Comments post={post} field={field} inPanel className="flex-1" />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
