'use client';

import { useId } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { captionLength, maxCaption } from '../rules';

type Props = Omit<React.ComponentProps<'textarea'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (text: string) => void;
  // too long, and the person has tried to send it
  tooLong: boolean;
};

// The caption of a post with a counter of its characters. The text is never cut.
export function CaptionField({ value, onChange, tooLong, ...props }: Props) {
  const t = useT();
  const id = useId();
  const length = captionLength(value);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {t('post.caption')}
      </label>
      <textarea
        id={id}
        rows={6}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={tooLong}
        aria-describedby={`${id}-count ${id}-error`}
        className="w-full resize-none rounded-lg border bg-muted px-3 py-2 text-base outline-none read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
        {...props}
      />
      <div className="flex justify-between gap-4 text-sm">
        <p id={`${id}-error`} className="text-danger">
          {tooLong && t('post.captionLong')}
        </p>
        <p id={`${id}-count`} className={cn('shrink-0 tabular-nums', length > maxCaption ? 'text-danger' : 'text-muted-foreground')}>
          {[length, maxCaption].join(' / ')}
        </p>
      </div>
    </div>
  );
}
