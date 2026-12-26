import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useLastNews } from '../api';

// Beside the heading of the chats: how many strangers wait for an answer (031).
export function RequestsLink({ onOpen, autoFocus }: { onOpen: () => void; autoFocus?: boolean }) {
  const t = useT();
  const count = useLastNews().data?.requests ?? 0;

  return (
    <button
      type="button"
      autoFocus={autoFocus}
      onClick={onOpen}
      className={cn(
        '-mr-2 h-11 shrink-0 rounded-md px-2 text-sm md:h-8 font-semibold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
        count === 0 && 'text-muted-foreground',
      )}
    >
      {count === 0 ? t('chat.requests') : t('chat.requestsWaiting', { count: String(count) })}
    </button>
  );
}

export function NoRequests() {
  const t = useT();
  return <p className="px-4 py-3 text-sm text-muted-foreground">{t('chat.noRequests')}</p>;
}
