'use client';

import { Popover as Primitive } from 'radix-ui';
import { cn } from '@/shared/lib/utils';

export const Popover = Primitive.Root;
export const PopoverTrigger = Primitive.Trigger;

// A small window at its button. Unlike a menu it can hold a field.
export function PopoverContent({ className, ...props }: React.ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        sideOffset={4}
        collisionPadding={8}
        className={cn('z-50 rounded-lg border bg-popover p-2 text-popover-foreground shadow-md outline-none', className)}
        {...props}
      />
    </Primitive.Portal>
  );
}
