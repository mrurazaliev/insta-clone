import { ChevronRight } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useLastNews } from '../api';

// Above the chats, only while strangers wait for an answer (031).
export function RequestsLine({ onOpen, autoFocus }: { onOpen: () => void; autoFocus?: boolean }) {
  const t = useT();
  const count = useLastNews().data?.requests;
  if (!count) return null;

  return (
    <button
      type="button"
      autoFocus={autoFocus}
      onClick={onOpen}
      className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {t('chat.requests', { count: String(count) })}
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </button>
  );
}

export function NoRequests() {
  const t = useT();
  return <p className="px-8 py-16 text-center text-muted-foreground">{t('chat.noRequests')}</p>;
}
