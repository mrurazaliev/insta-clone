import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import type { Filter } from '../api';

const filters: [Filter, TextKey][] = [
  ['all', 'notification.all'],
  ['following', 'notification.following'],
  ['comments', 'notification.comments'],
  ['follows', 'notification.follows'],
  ['mentions', 'notification.mentions'],
];

// One row that scrolls sideways, on a wide screen too. A phone gets buttons for a finger.
export function Filters({ chosen, onChoose }: { chosen: Filter; onChoose: (filter: Filter) => void }) {
  const t = useT();

  return (
    <div role="group" aria-label={t('notification.filters')} className="flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
      {filters.map(([filter, name]) => (
        <button
          key={filter}
          type="button"
          aria-pressed={filter === chosen}
          onClick={(event) => {
            onChoose(filter);
            event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          }}
          className={cn(
            'h-11 shrink-0 rounded-full md:h-9 border px-4 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
            filter === chosen && 'border-transparent bg-muted',
          )}
        >
          {t(name)}
        </button>
      ))}
    </div>
  );
}
