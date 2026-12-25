'use client';

import { AlertDialog as Primitive } from 'radix-ui';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from './button';
import { useReturnFocus } from './use-return-focus';

type Props = {
  question: string;
  // what the person agrees to, on the button
  action: string;
  onConfirm: () => void;
  onCancel: () => void;
  // it is being done: another answer is not possible
  locked?: boolean;
  // it was agreed to but has not begun: only «Cancel» is possible
  waiting?: boolean;
  // what is happening, or an error
  children?: React.ReactNode;
};

// A question above everything else, open while it is rendered. Escape is «Cancel».
export function Confirm({ question, action, onConfirm, onCancel, locked, waiting, children }: Props) {
  const t = useT();
  const focus = useReturnFocus();

  return (
    <Primitive.Root open onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Primitive.Content
          aria-describedby={undefined}
          {...focus}
          className="fixed top-1/2 left-1/2 z-50 flex w-[min(24rem,calc(100vw-2rem))] -translate-1/2 flex-col gap-4 rounded-xl bg-popover p-6 text-popover-foreground shadow-lg outline-none"
        >
          <Primitive.Title className="text-center">{question}</Primitive.Title>
          {children}
          <div className="flex justify-center gap-2">
            <Primitive.Cancel asChild>
              <Button variant="ghost" disabled={locked}>
                {t('action.cancel')}
              </Button>
            </Primitive.Cancel>
            <Button onClick={onConfirm} disabled={locked || waiting}>
              {action}
            </Button>
          </div>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
