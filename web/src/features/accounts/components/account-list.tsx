'use client';

import { Check } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import type { HeldAccount } from '../api';

type Props = {
  accounts: HeldAccount[];
  locked: boolean;
  onSwitch: (username: string) => void;
  onRemove: (username: string) => void;
};

// Photo and name. The open account has a mark; the others have «Remove».
export function AccountList({ accounts, locked, onSwitch, onRemove }: Props) {
  const t = useT();

  return (
    <ul className="flex flex-col">
      {accounts.map(({ username, avatar, current }) => (
        <li key={username} className="flex items-center gap-2">
          <button
            type="button"
            disabled={locked || current}
            aria-current={current ? 'true' : undefined}
            onClick={() => onSwitch(username)}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg p-3 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-100"
          >
            <Avatar username={username} link={avatar} className="size-11" />
            <span className="min-w-0 flex-1 truncate font-semibold">{username}</span>
            {current && <Check aria-hidden className="size-5 shrink-0" />}
          </button>
          {!current && (
            <Button variant="ghost" className="min-h-11" disabled={locked} onClick={() => onRemove(username)}>
              {t('accounts.remove')}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
