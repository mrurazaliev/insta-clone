'use client';

import { useId } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { maxText, textLength } from '@/shared/lib/text-rules';
import { cn } from '@/shared/lib/utils';
import { EmojiPicker } from './emoji-picker';

type Props = Omit<React.ComponentProps<'textarea'>, 'value' | 'onChange' | 'ref'> & {
  ref: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (text: string) => void;
  // too long, and the person has tried to send it
  tooLong: boolean;
};

// The caption of a post with emoji and a counter of its characters. The text is never cut.
export function CaptionField({ ref, value, onChange, tooLong, ...props }: Props) {
  const t = useT();
  const id = useId();
  const length = textLength(value);

  // in the place where the person has stopped writing
  const insert = (emoji: string) => {
    const field = ref.current!;
    field.setRangeText(emoji, field.selectionStart, field.selectionEnd, 'end');
    onChange(field.value);
  };

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {t('post.caption')}
      </label>
      <textarea
        ref={ref}
        id={id}
        rows={6}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={tooLong}
        aria-describedby={`${id}-count ${id}-error`}
        className="w-full resize-none rounded-lg border bg-muted px-3 py-2 text-base outline-none read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
        {...props}
      />
      <div className="flex items-center justify-between gap-4 text-sm">
        <EmojiPicker disabled={props.readOnly} onPick={insert} onClosed={() => ref.current?.focus()} />
        <p id={`${id}-error`} className="flex-1 text-danger">
          {tooLong && t('post.captionLong')}
        </p>
        <p id={`${id}-count`} className={cn('shrink-0 tabular-nums', length > maxText ? 'text-danger' : 'text-muted-foreground')}>
          {[length, maxText].join(' / ')}
        </p>
      </div>
    </div>
  );
}
