'use client';

import { X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { buttonVariants } from './button';
import { useReturnFocus } from './use-return-focus';

type Props = {
  title: string;
  onClose: () => void;
  // something is being sent: the cross does not work
  locked?: boolean;
  // from md, for a window with two columns
  wide?: boolean;
  // in the middle of the screen also on a phone
  small?: boolean;
  // the title stands in the middle
  centred?: boolean;
  // the cross stands at the left
  closeFirst?: boolean;
  children: React.ReactNode;
};

// A window above the page, open while it is rendered. On a phone it takes the whole screen, if it is not small. The focus stays inside.
// A click beside it does not close it: too easy to lose what was done.
export function Dialog({ title, onClose, locked, wide, small, centred, closeFirst, children }: Props) {
  const t = useT();
  const focus = useReturnFocus();

  return (
    <Primitive.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Primitive.Content
          aria-describedby={undefined}
          {...focus}
          onInteractOutside={(event) => event.preventDefault()}
          className={cn(
            'fixed inset-0 z-50 flex flex-col bg-popover text-popover-foreground outline-none md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[92dvh] md:-translate-1/2 md:rounded-xl',
            wide ? 'md:w-[min(56rem,calc(100vw-2rem))]' : 'md:w-[32rem]',
            small && 'inset-auto top-1/2 left-1/2 w-[min(24rem,calc(100vw-2rem))] -translate-1/2 rounded-xl md:w-96',
          )}
        >
          <header className={cn('flex h-14 shrink-0 items-center justify-between gap-2 border-b', closeFirst ? 'pr-4 pl-2' : 'pr-2 pl-4')}>
            <Primitive.Title className={cn('truncate font-semibold', centred && 'flex-1 text-center', centred && (closeFirst ? 'pr-10 max-md:pr-11' : 'pl-7'))}>{title}</Primitive.Title>
            <Primitive.Close
              disabled={locked}
              aria-label={t('action.close')}
              title={t('action.close')}
              className={buttonVariants({ variant: 'ghost', size: 'icon', className: cn(small ? 'size-11' : 'max-md:size-11', closeFirst && 'order-first') })}
            >
              <X aria-hidden className="size-5" />
            </Primitive.Close>
          </header>
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
