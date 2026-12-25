'use client';

import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';

// Shown as it was written, with its line breaks. HTML in it is only text (R-058).
// A folded caption has two lines and «more», if there is more.
export function PostCaption({ text, folded = false }: { text: string; folded?: boolean }) {
  const t = useT();
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [isOpen, setIsOpen] = useState(!folded);
  const [isLong, setIsLong] = useState(false);

  // only the browser knows how many lines there are, and it changes with the width of the window
  useEffect(() => {
    const element = paragraph.current;
    if (isOpen || !element) return;
    const observer = new ResizeObserver(() => setIsLong(element.scrollHeight > element.clientHeight + 1));
    observer.observe(element);
    return () => observer.disconnect();
  }, [isOpen, text]);

  return (
    <>
      <p ref={paragraph} className={cn('wrap-anywhere whitespace-pre-wrap', !isOpen && 'line-clamp-2')}>
        {text}
      </p>
      {isLong && !isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="rounded-sm text-muted-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('post.more')}
        </button>
      )}
    </>
  );
}
