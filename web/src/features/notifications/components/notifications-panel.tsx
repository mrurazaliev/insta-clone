'use client';

import { X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { useT } from '@/shared/lib/i18n/use-t';
import { useGoBackOnce } from '@/shared/lib/use-go-back-once';
import { buttonVariants } from '@/shared/ui/button';
import { useReturnFocus } from '@/shared/ui/use-return-focus';
import { useBell } from '../use-bell';
import { NotificationsList } from './notifications-list';

// The section above the page it was opened from, at the left beside the menu, which opens above it (app-shell.tsx); a phone gives it the whole
// screen. Like the window of a post it is a step in the history, and closes by going back (plan 023, D1 and D2):
// Next.js keeps it when a link leads to another page, so it is shown only at its own address.
export function NotificationsPanel() {
  return usePathname() === '/notifications' ? <Panel /> : null;
}

function Panel() {
  const t = useT();
  const focus = useReturnFocus();
  const close = useGoBackOnce();
  // pressed again, it closes the panel
  useBell(close);

  return (
    // not modal: the menu beside it works as always (001-AC1)
    <Dialog.Root open modal={false} onOpenChange={(isOpen) => !isOpen && close()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          {...focus}
          onFocusOutside={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => {
            // what was pressed does its own work; a link leaves this address, and the panel with it
            if ((event.target as Element).closest('a, button, [role=dialog], [role=menu]')) event.preventDefault();
          }}
          className="fixed inset-0 z-30 flex flex-col bg-background outline-none md:right-auto md:left-18 md:z-10 md:w-100 md:border-r md:shadow-2xl"
        >
          <header className="flex shrink-0 items-center justify-between gap-2 py-3 pr-2 pl-4 md:pt-6">
            <Dialog.Title className="truncate text-xl font-semibold">{t('nav.notifications')}</Dialog.Title>
            <Dialog.Close
              aria-label={t('action.close')}
              title={t('action.close')}
              className={buttonVariants({ variant: 'ghost', size: 'icon' })}
            >
              <X aria-hidden className="size-6" />
            </Dialog.Close>
          </header>
          {/* `relative` keeps the hidden texts of the rows inside */}
          <div className="relative min-h-0 flex-1 overflow-y-auto">
            <NotificationsList />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
