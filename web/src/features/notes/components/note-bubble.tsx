import { Music } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import type { Note } from '../api';

// The cloud above a photo, with its two drops. It is empty while a person has no note.
export function NoteBubble({ note, className }: { note: Note | null; className?: string }) {
  const t = useT();

  return (
    <Cloud className={className}>
      {note?.text && <span className="line-clamp-2 wrap-anywhere">{note.text}</span>}
      {note?.song && (
        <span className="flex items-center gap-1">
          <Music aria-hidden className="size-3 shrink-0" />
          <span className="truncate">{note.song.title}</span>
        </span>
      )}
      {!note && <span className="text-muted-foreground">{t('note.hint')}</span>}
    </Cloud>
  );
}

export function Cloud({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'relative flex w-max max-w-full flex-col rounded-2xl border bg-popover px-2.5 py-1.5 text-left text-xs text-popover-foreground shadow-md',
        'before:absolute before:-bottom-1.5 before:left-3 before:size-2.5 before:rounded-full before:border-b before:border-border before:bg-popover',
        'after:absolute after:-bottom-3 after:left-5 after:size-1.5 after:rounded-full after:bg-popover after:shadow',
        className,
      )}
    >
      {children}
    </span>
  );
}
